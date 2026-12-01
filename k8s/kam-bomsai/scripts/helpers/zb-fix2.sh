#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; cd "$N" || exit 1
F=k8s/kam-bomsai/observability; H=$F/secrets/loki-htpasswd.sops.yaml; C=$F/secrets/loki-push-creds.sops.yaml; ns=kam-bomsai
stop() { echo "STOP: $1"; exit 1; }
mask() { awk '{ if ($0 ~ /^ +(name|namespace): /) print; else if ($0 ~ /^(apiVersion|kind|type): /) print; else if ($0 ~ /^ *[A-Za-z_.-]+: *$/) print; else if ($0 ~ /^ *[A-Za-z_.-]+: /) {sub(/: .*/, ": <hidden>"); print} else print "  <hidden-line>" }'; }
echo "== preconditions =="
[ "$(git branch --show-current)" = "main" ] || stop "not on main"
git fetch -q origin; a=$(git rev-list --count origin/main..HEAD); echo "unpushed commits: $a (want 3)"; [ "$a" = "3" ] || stop "unexpected number of local commits"
git log -1 --format=%s | grep -q "fixes Tilt decode" || stop "HEAD is not the push-creds fix"
st=$(git status --short); [ "$st" = " M k8s/observability/promtail-config.yml" ] || stop "unexpected working tree: $st"
command -v openssl >/dev/null || stop "openssl missing"
umask 077; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
u=$(sops -d --extract '["stringData"]["LOKI_USER"]' "$C" 2>/dev/null); p=$(sops -d --extract '["stringData"]["LOKI_PASSWORD"]' "$C" 2>/dev/null)
[ -n "$u" ] && [ -n "$p" ] || stop "cannot read LOKI_USER or LOKI_PASSWORD"
case "$u$p" in *"'"*|*" "*) stop "user or password has a quote or space, will not build it automatically";; esac
echo "user length: ${#u}  password length: ${#p}"
echo "== 1. build the new secret (values never printed) =="
hash=$(printf '%s' "$p" | openssl passwd -apr1 -stdin) || stop "hashing failed"
case "$hash" in '$apr1$'*) ;; *) stop "unexpected hash format";; esac
{
  printf 'apiVersion: v1\nkind: Secret\nmetadata:\n    name: loki-htpasswd\n    namespace: %s\ntype: Opaque\nstringData:\n' "$ns"
  printf "    loki-htpasswd: '%s:%s'\n" "$u" "$hash"
} > "$tmp/fixed.yaml"
mask < "$tmp/fixed.yaml"
echo "== 2. server dry run (status only) =="
o=$(kubectl apply --dry-run=server -f "$tmp/fixed.yaml" 2>&1 | head -2 | cut -c1-120); echo " $o"
echo "$o" | grep -qE "(configured|created|unchanged)" || stop "API server rejected the secret"
echo "== 3. encrypt with the repo sops rules =="
sops -e --input-type yaml --output-type yaml --filename-override "$H" "$tmp/fixed.yaml" > "$tmp/enc.yaml" || stop "sops encrypt failed"
n=$(awk '/^stringData:/{s=1;next} /^[^ ]/{s=0} s' "$tmp/enc.yaml" | wc -l); b=$(awk '/^stringData:/{s=1;next} /^[^ ]/{s=0} s && $0 !~ /ENC\[/' "$tmp/enc.yaml" | wc -l)
echo " stringData lines: $n (want 1)  not encrypted: $b (want 0)"; [ "$n" = "1" ] && [ "$b" = "0" ] || stop "encryption check failed"
chk=$(sops -d --extract '["stringData"]["loki-htpasswd"]' "$tmp/enc.yaml" 2>/dev/null)
[ "$chk" = "$u:$hash" ] || stop "stored value differs"
back=$(sops -d "$tmp/enc.yaml" 2>/dev/null)
echo "$back" | grep -q '^    name: loki-htpasswd$' && echo "$back" | grep -q "^    namespace: $ns$" || stop "metadata differs"
echo " value and metadata round trip OK"
cp "$tmp/enc.yaml" "$H"
o=$(sops -d "$H" | kubectl apply --dry-run=server -f - 2>&1 | head -2 | cut -c1-120); echo " decode as tilt does: $o"
echo "$o" | grep -qE "(configured|created|unchanged)" || stop "new file does not decode"
echo "== 4. one new local commit =="
git add "$H"; [ "$(git diff --cached --name-only | wc -l)" = "1" ] || stop "expected exactly 1 staged file"
git commit -q -m "kam-bomsai observability: loki-htpasswd uses the push-creds user, with namespace [skip ci]"
git log --oneline -4; git status --short
echo "== 5. make tilt reload and check the live secret =="
touch Tiltfile; sleep 25
live=$(kubectl get secret loki-htpasswd -n $ns -o jsonpath='{.data.loki-htpasswd}' 2>/dev/null | base64 -d 2>/dev/null | cut -d: -f1)
[ "$live" = "$u" ] && echo " live user in $ns matches LOKI_USER: yes" || echo " live user in $ns matches LOKI_USER: NO (tilt may still be applying, wait 30s and recheck)"
echo " tilt errors: $(tail -n 200 $HOME/.cache/botany-tilt/tilt.log | grep -c 'Error in k8s_yaml') (want 0)   frontend9010=$(curl -s -m 4 -o /dev/null -w %{http_code} http://127.0.0.1:9010/)"
echo "RESULT: paste this output, nothing pushed"
