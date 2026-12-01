#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; ns=kam-bomsai; cd "$N" || exit 1
O=k8s/kam-bomsai/observability
mask() { sed -E 's#(://[^:/ ]+:)[^@ ]*@#\1<pw>@#g; s/(pass(word)?|token|secret)([": =]+)[A-Za-z0-9+=_-]{8,}/\1\3<hidden>/Ig'; }
getv() { local v; v=$(sops -d --extract "[\"stringData\"][\"$2\"]" "$1" 2>/dev/null); [ -n "$v" ] || v=$(sops -d --extract "[\"data\"][\"$2\"]" "$1" 2>/dev/null | base64 -d 2>/dev/null); printf '%s' "$v"; }
echo "== 1. kustomization changes in the 4 commits =="
git diff origin/main..HEAD -- $O/kustomization.yaml | grep -E '^[+-]' | grep -vE '^(\+\+\+|---)' | cut -c1-130
echo "== 2. promtail-config.yml in our folder (key lines, masked) =="
grep -nE 'url:|source_labels|separator|target_label|regex|replacement' $O/promtail-config.yml | mask | cut -c1-150
echo "== 3. env patches (names and secret references only) =="
grep -nE 'name:|secretRef|secretKeyRef|key:|configMapRef' $O/env-patch-promtail.yaml $O/env-patch-grafana.yaml | sed "s#$O/##" | cut -c1-120
echo "== 4. SOPS secret structure (kind, name, namespace, key names only) =="
for f in $O/secrets/loki-push-creds.sops.yaml $O/secrets/loki-htpasswd.sops.yaml; do
  sops -d --output-type json $f 2>/dev/null | jq -c '{kind, name:.metadata.name, ns:.metadata.namespace, stringData:((.stringData//{})|keys), data:((.data//{})|keys)}' 2>&1
done
echo "== 5. are the file values base64 text? (decoded user and lengths only) =="
u1=$(getv $O/secrets/loki-push-creds.sops.yaml LOKI_USER); p1=$(getv $O/secrets/loki-push-creds.sops.yaml LOKI_PASSWORD)
du=$(printf '%s' "$u1" | base64 -d 2>/dev/null); dp=$(printf '%s' "$p1" | base64 -d 2>/dev/null)
echo "file user [$u1] decodes to [$du]; file password length ${#p1} decodes to length ${#dp}"
unset p1 dp
echo "== 6. cluster htpasswd (user and hash type only) =="
l=$(kubectl get secret loki-htpasswd -n $ns -o json | jq -r '.data|to_entries[0].value' | base64 -d | head -1); h=${l#*:}
echo "cluster htpasswd user [${l%%:*}] hash type ${h:0:5}"
echo "== 7. .env key names only =="
if [ -f .env ]; then grep -oE '^(LOKI|PROM|GF|GRAFANA)[A-Z_]*' .env | sort -u | paste -sd' '; else echo "no .env in $N"; fi
echo "== 8. tilt =="; echo "Tiltfile lines mentioning observability: $(grep -c observability Tiltfile)  tilt procs: $(pgrep -fc '^tilt up')"
