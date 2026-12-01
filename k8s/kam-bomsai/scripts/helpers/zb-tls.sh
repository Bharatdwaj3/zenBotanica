#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"
cd "$N" || { echo "STOP: no clone"; exit 1; }
out=infra/dev/secrets/kam-tls-secret.sops.yaml
echo "== preconditions =="
echo "dirty files in clone: $(git status --short | wc -l)"
[ "$(git status --short | wc -l)" = "0" ] || { echo "STOP: clone not clean"; exit 1; }
[ ! -e "$out" ] || { echo "STOP: $out exists, not touching it"; exit 1; }
a="visitor-services-secrets.sops.yaml"
echo "Tiltfile anchor lines: $(grep -c "$a" Tiltfile)"
[ "$(grep -c "$a" Tiltfile)" = "1" ] || { echo "STOP: anchor not unique"; exit 1; }
for t in openssl sops python3 base64 shred cmp; do command -v $t >/dev/null || { echo "STOP: missing $t"; exit 1; }; done
umask 077; tmp=$(mktemp -d "$D/tls.XXXXXX")
cleanup() { shred -u "$tmp/tls.key" "$tmp/secret.yaml" "$tmp/dec.yaml" "$tmp/rt.key" 2>/dev/null; rm -f "$tmp/tls.crt" "$tmp/rt.crt" "$tmp/enc.yaml" "$tmp/sops.err"; rmdir "$tmp" 2>/dev/null; }
trap cleanup EXIT
echo "== generate cert =="
san="DNS:*.127.0.0.1.sslip.io"
for x in gardeners grove marketplace tending visitor-services frontend mailhog; do san="$san,DNS:$x.127.0.0.1.sslip.io"; done
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 365 -subj "/CN=kam-bomsai dev/O=Dev" -addext "subjectAltName=$san" -keyout "$tmp/tls.key" -out "$tmp/tls.crt" 2>/dev/null || { echo "STOP: openssl failed"; exit 1; }
printf 'apiVersion: v1\nkind: Secret\nmetadata:\n  name: kam-tls\n  namespace: kam-bomsai\ntype: kubernetes.io/tls\ndata:\n  tls.crt: %s\n  tls.key: %s\n' "$(base64 -w0 "$tmp/tls.crt")" "$(base64 -w0 "$tmp/tls.key")" > "$tmp/secret.yaml"
sops -e --filename-override "$out" --input-type yaml --output-type yaml "$tmp/secret.yaml" > "$tmp/enc.yaml" 2>"$tmp/sops.err" || { echo "STOP: sops failed"; head -3 "$tmp/sops.err"; exit 1; }
echo "== checks =="
ok=1
n=$(grep -c 'ENC\[' "$tmp/enc.yaml"); echo "1. ENC[ values (crt, key, mac): $n (want 3)"; [ "$n" = "3" ] || ok=0
echo "   layout of the data section (ciphertext cut):"
awk '/^sops:/{exit} {print}' "$tmp/enc.yaml" | cut -c1-48 | sed 's/^/   /'
p=$(grep -cF -e "$(base64 -w0 "$tmp/tls.key")" -e "$(base64 -w0 "$tmp/tls.crt")" "$tmp/enc.yaml"); echo "2. lines holding the plain cert/key text: $p (want 0)"; [ "$p" = "0" ] || ok=0
sops -d "$tmp/enc.yaml" > "$tmp/dec.yaml" 2>/dev/null; echo "3. decrypts: $([ -s "$tmp/dec.yaml" ] && echo yes || echo NO)"; [ -s "$tmp/dec.yaml" ] || ok=0
for f in crt key; do
  grep "tls.$f" "$tmp/dec.yaml" | awk '{print $2}' | base64 -d > "$tmp/rt.$f" 2>/dev/null
  if cmp -s "$tmp/rt.$f" "$tmp/tls.$f"; then echo "4. round-trip $f: identical"; else echo "4. round-trip $f: DIFFERENT"; ok=0; fi
done
[ "$ok" = "1" ] || { echo "STOP: a check failed, nothing written"; exit 1; }
cp -n "$tmp/enc.yaml" "$out" && echo "wrote $out"
echo "== what the file contains (no key printed) =="
grep -E '^ *(name|namespace|type):' "$tmp/dec.yaml"
echo "SAN entries: $(openssl x509 -in "$tmp/tls.crt" -noout -ext subjectAltName 2>/dev/null | tr ',' '\n' | grep -c DNS)"
echo "expiry: $(openssl x509 -in "$tmp/tls.crt" -noout -enddate)"
echo "== Tiltfile: one line after the visitor-services secret =="
python3 -I - <<'PY'
p='Tiltfile'; s=open(p,newline='').read()
a="k8s_yaml(local('/usr/local/bin/sops -d infra/dev/secrets/visitor-services-secrets.sops.yaml', quiet=True))"
n="k8s_yaml(local('/usr/local/bin/sops -d infra/dev/secrets/kam-tls-secret.sops.yaml', quiet=True))"
assert s.count(a)==1, 'anchor line not found exactly once'
assert n not in s, 'tls line already present'
e='\r\n' if '\r\n' in s else '\n'
open(p,'w',newline='').write(s.replace(a,a+e+n,1)); print('Tiltfile edited')
PY
git diff --stat; git status --short
echo "== live: Tilt reloads and applies the secret =="
for i in $(seq 1 12); do r=$(kubectl get secret kam-tls -n kam-bomsai --no-headers 2>/dev/null | awk '{print $1,$2}'); [ -n "$r" ] && break; sleep 5; done
echo "secret in cluster: ${r:-not yet (check the Tilt log)}"
