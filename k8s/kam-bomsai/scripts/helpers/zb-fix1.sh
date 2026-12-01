#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; cd "$N" || exit 1
F=k8s/kam-bomsai/observability; P=$F/secrets/loki-push-creds.sops.yaml
stop() { echo "STOP: $1"; exit 1; }
mask() { awk '{ if ($0 ~ /^ +(name|namespace): /) print; else if ($0 ~ /^(apiVersion|kind|type): /) print; else if ($0 ~ /^ *[A-Za-z_.-]+: *$/) print; else if ($0 ~ /^ *[A-Za-z_.-]+: /) {sub(/: .*/, ": <hidden>"); print} else print "  <hidden-line>" }'; }
echo "== preconditions =="
[ "$(git branch --show-current)" = "main" ] || stop "not on main"
git fetch -q origin; a=$(git rev-list --count origin/main..HEAD); echo "unpushed commits: $a (want 2)"; [ "$a" = "2" ] || stop "unexpected number of local commits"
git log -1 --format=%s | grep -q "align loki user and password secrets" || stop "HEAD is not the secrets commit"
st=$(git status --short); [ "$st" = " M k8s/observability/promtail-config.yml" ] || stop "unexpected working tree: $st"
sops --version >/dev/null 2>&1 || stop "sops missing"
umask 077; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
sops -d "$P" > "$tmp/plain.yaml" || stop "cannot decrypt"
[ "$(grep -c '^data:$' $tmp/plain.yaml)" = "1" ] || stop "expected exactly one data: section"
[ "$(grep -c '^stringData:$' $tmp/plain.yaml)" = "0" ] || stop "already has stringData"
[ "$(grep -c '^    name: loki-push-creds$' $tmp/plain.yaml)" = "1" ] || stop "name line not found once"
[ "$(grep -c '^    namespace:' $tmp/plain.yaml)" = "0" ] || stop "namespace already present"
echo "== 1. transform =="
sed -e 's/^data:$/stringData:/' -e 's/^    name: loki-push-creds$/    name: loki-push-creds\n    namespace: kam-bomsai/' "$tmp/plain.yaml" > "$tmp/fixed.yaml"
mask < "$tmp/fixed.yaml"
echo "== 2. server dry run (status only) =="
o=$(kubectl apply --dry-run=server -f "$tmp/fixed.yaml" 2>&1 | head -2 | cut -c1-120); echo " $o"
echo "$o" | grep -qE "(configured|created|unchanged)" || stop "API server rejected the secret"
echo "== 3. re-encrypt with the repo sops rules =="
sops -e --input-type yaml --output-type yaml --filename-override "$P" "$tmp/fixed.yaml" > "$tmp/enc.yaml" || stop "sops encrypt failed"
n=$(awk '/^stringData:/{s=1;next} /^[^ ]/{s=0} s' "$tmp/enc.yaml" | wc -l); b=$(awk '/^stringData:/{s=1;next} /^[^ ]/{s=0} s && $0 !~ /ENC\[/' "$tmp/enc.yaml" | wc -l)
echo " stringData lines: $n (want 4)  not encrypted: $b (want 0)"; [ "$n" = "4" ] && [ "$b" = "0" ] || stop "encryption check failed"
sops -d --input-type yaml --output-type yaml "$tmp/enc.yaml" > "$tmp/back.yaml" 2>/dev/null; cmp -s "$tmp/back.yaml" "$tmp/fixed.yaml" || stop "round trip differs"
echo " round trip OK"
cp "$tmp/enc.yaml" "$P"
echo "== 4. decode as tilt does =="
o=$(sops -d "$P" | kubectl apply --dry-run=server -f - 2>&1 | head -2 | cut -c1-120); echo " $o"
echo "$o" | grep -qE "(configured|created|unchanged)" || stop "new file does not decode"
echo "== 5. one new local commit =="
git add "$P"; [ "$(git diff --cached --name-only | wc -l)" = "1" ] || stop "expected exactly 1 staged file"
git commit -q -m "kam-bomsai observability: loki-push-creds as stringData with namespace, fixes Tilt decode [skip ci]"
git log --oneline -3; git status --short
echo "== 6. other secret: structure only =="
sops -d $F/secrets/loki-htpasswd.sops.yaml 2>&1 | mask | head -12
echo "== 7. make tilt reload =="
touch Tiltfile
for i in $(seq 1 24); do c=$(curl -s -m 4 -o /dev/null -w %{http_code} http://127.0.0.1:9010/); [ "$c" = "200" ] && break; sleep 5; done
echo " frontend9010=$c (want 200)  grove9001=$(curl -s -m 4 -o /dev/null -w %{http_code} http://127.0.0.1:9001/) (404 is normal)"
echo " tilt errors: $(tail -n 200 $HOME/.cache/botany-tilt/tilt.log | grep -c 'Error in k8s_yaml') (want 0)"
echo "RESULT: paste this output, nothing pushed"
