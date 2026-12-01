#!/usr/bin/env bash
set -o pipefail
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"; cd "$N" || exit 1
O=k8s/kam-bomsai/observability; F1=$O/secrets/loki-push-creds.sops.yaml; F2=$O/secrets/loki-htpasswd.sops.yaml; C=$O/promtail-config.yml
ts=$(date +%Y%m%d-%H%M%S)
stop() { echo "STOP: $1"; exit 1; }
for b in sops openssl python3 jq kubectl; do command -v $b >/dev/null || stop "$b missing"; done
echo "== 1. preconditions =="
echo "uncommitted changes in the observability folder: $(git status --short -- $O | wc -l) (want 0)"
[ -z "$(git status --short -- $O)" ] || stop "folder has uncommitted changes"
echo "head: $(git log --oneline -1 | cut -c1-80)"
u1=$(grep -cF 'url: http://${LOKI_USER}:${LOKI_PASSWORD}@' $C); r1=$(grep -cF '/var/log/pods/*$1/*/*.log' $C)
echo "promtail URL env-form lines: $u1 (want 1)  old relabel rule lines: $r1 (want 1)"
[ "$u1" = 1 ] && [ "$r1" = 1 ] || stop "promtail-config.yml is not as expected, nothing changed"
cp -p $F1 "$D/loki-push-creds.sops.yaml.$ts.bak"; cp -p $F2 "$D/loki-htpasswd.sops.yaml.$ts.bak"; cp -p $C "$D/promtail-config.yml.$ts.bak"
echo "backups of the 3 files written to $D (outside the repo)"
echo "== 2. promtail relabel rule: escape for expand-env =="
python3 -I - "$C" <<'PY'
import sys
p = sys.argv[1]; s = open(p, newline='').read()
a = 'replacement: /var/log/pods/*$1/*/*.log'
assert s.count(a) == 1, 'rule not found exactly once'
open(p, 'w', newline='').write(s.replace(a, 'replacement: /var/log/pods/*$$1/*/*.log', 1)); print('promtail rule edited')
PY
r=$(kubectl kustomize k8s/kam-bomsai 2>&1); rc=$?
new=$(echo "$r" | grep -cF '/var/log/pods/*$$1/*/*.log'); old=$(echo "$r" | grep -cF '/var/log/pods/*$1/*/*.log'); lit=$(echo "$r" | grep -cE 'url: http://[A-Za-z0-9_-]+:[A-Za-z0-9]{6,}@')
echo "render exit=$rc new rule=$new (want 1) old rule=$old (want 0) literal-password URLs=$lit (want 0)"
derr=""; ok=1; [ "$rc" = 0 ] && [ "$new" = 1 ] && [ "$old" = 0 ] && [ "$lit" = 0 ] || ok=0
[ "$ok" = 1 ] && { derr=$(echo "$r" | kubectl apply --dry-run=server -f - 2>&1 | grep -viE ' (configured|unchanged|created)( \(server dry run\))?$' | head -4); [ -z "$derr" ] || ok=0; }
if [ "$ok" != 1 ]; then echo "render or dry run failed"; [ -n "$derr" ] && echo "$derr"; cp -p "$D/promtail-config.yml.$ts.bak" $C; echo "promtail-config.yml restored from backup, secrets untouched"; exit 1; fi
echo "render and server dry run OK (nothing applied)"
echo "== 3. new credential pair (never printed) =="
export ZB_PW=$(openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c 32)
[ "${#ZB_PW}" = 32 ] || stop "password generation failed, secrets untouched"
export ZB_HASH=$(printf '%s' "$ZB_PW" | openssl passwd -apr1 -stdin)
case "$ZB_HASH" in '$apr1$'*) ;; *) stop "hash generation failed, secrets untouched";; esac
enc() { sops -d --input-type yaml --output-type yaml "$1" | python3 -I "$2" | sops -e --filename-override "$1" --input-type yaml --output-type yaml /dev/stdin > "$3"; }
enc $F1 "$D/zb-rot-push.py" "$D/loki-push-creds.new" || stop "push-creds rewrite failed, secrets untouched"
enc $F2 "$D/zb-rot-htp.py" "$D/loki-htpasswd.new" || stop "htpasswd rewrite failed, secrets untouched"
echo "== 4. verify the new encrypted files (yes/no only) =="
getn() { sops -d --input-type yaml --output-type json "$1" | jq -r --arg k "$2" '.stringData[$k]'; }
sig() { sops -d --input-type yaml --output-type json "$1" | jq -S -c '{apiVersion,kind,metadata,type,keys:((.stringData//{})|keys)}'; }
P="$D/loki-push-creds.new"; H="$D/loki-htpasswd.new"
l=$(getn $H loki-htpasswd | head -1); hh=${l#*:}; salt=$(printf '%s' "$hh" | cut -d'$' -f3)
calc=$(printf '%s' "$(getn $P LOKI_PASSWORD)" | openssl passwd -apr1 -salt "$salt" -stdin)
c1=$([ "$(getn $P LOKI_USER)" = loki-user ] && [ "$(getn $P username)" = loki-user ] && [ "${l%%:*}" = loki-user ] && echo yes || echo NO)
c2=$([ "$(getn $P LOKI_PASSWORD)" = "$ZB_PW" ] && [ "$(getn $P password)" = "$ZB_PW" ] && echo yes || echo NO)
c3=$([ -n "$calc" ] && [ "$calc" = "$hh" ] && echo yes || echo NO)
c4=$([ "$(sig $F1)" = "$(sig $P)" ] && [ "$(sig $F2)" = "$(sig $H)" ] && echo yes || echo NO)
c5=$(grep -qF "$ZB_PW" $P $H && echo NO || echo yes)
c6=$([ "$(grep -c 'ENC\[' $P)" -gt 0 ] && [ "$(grep -c 'ENC\[' $H)" -gt 0 ] && echo yes || echo NO)
echo "users are loki-user everywhere: $c1"; echo "both password keys equal the generated one: $c2"; echo "htpasswd hash matches that password: $c3"
echo "metadata, type and key names unchanged: $c4"; echo "no plaintext password in the new files: $c5"; echo "files are SOPS-encrypted: $c6"
for c in $c1 $c2 $c3 $c4 $c5 $c6; do [ "$c" = yes ] || { unset ZB_PW ZB_HASH; stop "a check failed, secrets in the repo untouched"; }; done
mv "$P" $F1 && mv "$H" $F2 || stop "move failed"
unset ZB_PW ZB_HASH
echo "== 5. result =="
git status --short; git diff --stat | tail -4
git diff -U0 -- $C | grep -E '^[-+] ' | cut -c1-110
echo "cluster untouched, tilt procs: $(pgrep -fc '^tilt up')"
