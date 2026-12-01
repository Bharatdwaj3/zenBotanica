cd "${REDASH_DIR:-/mnt/c/Users/Jay/redash}" || exit 1
D="$HOME/.cache/botany-tilt"; O=k8s/kam-bomsai/observability; . "$D/obs.env"
[ -f "$O/kustomization.yaml" ] || { echo "STOP: run parts 2 to 4 first"; exit 1; }
[ -z "$(find "$O/secrets" -type f 2>/dev/null)" ] || { echo "STOP: $O/secrets already has files"; exit 1; }
mkdir -p "$O/secrets"; umask 077; tmp=$(mktemp -d "$D/obs.XXXXXX")
cleanup() { shred -u "$tmp"/*.yaml "$tmp"/*.dec 2>/dev/null; rm -f "$tmp"/*.enc "$tmp/sops.err"; rmdir "$tmp" 2>/dev/null; }
trap cleanup EXIT
rand() { tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24; }
hdr() { printf 'apiVersion: v1\nkind: Secret\nmetadata:\n  name: %s\n  namespace: kam-bomsai\ntype: Opaque\nstringData:\n' "$1"; }
enc() {
  local name="$1"; shift; local ok=1 p
  sops -e --filename-override "$O/secrets/$name.sops.yaml" --input-type yaml --output-type yaml "$tmp/$name.yaml" > "$tmp/$name.enc" 2>"$tmp/sops.err" || { echo "STOP: sops failed for $name"; head -2 "$tmp/sops.err"; exit 1; }
  sops -d --input-type yaml --output-type yaml "$tmp/$name.enc" > "$tmp/$name.dec" 2>/dev/null || ok=0
  for p in "$@"; do [ "$(grep -cF -e "$p" "$tmp/$name.enc")" = "0" ] || ok=0; [ "$(grep -cF -e "$p" "$tmp/$name.dec")" -ge 1 ] || ok=0; done
  grep -q 'ENC\[' "$tmp/$name.enc" || ok=0
  if [ "$ok" = "1" ]; then cp -n "$tmp/$name.enc" "$O/secrets/$name.sops.yaml" && echo "wrote $name.sops.yaml (encrypted, round-trip ok)"; else echo "STOP: checks failed for $name, nothing written for it"; exit 1; fi
}
GP=$(rand); LP=$(rand); PP=$(rand)
AH=$(printf '%s' "$LP" | openssl passwd -apr1 -stdin)
BH=$(PW="$PP" python3 -I -c "import bcrypt,os; h=bcrypt.hashpw(os.environ['PW'].encode(), bcrypt.gensalt(10)).decode(); print('\$2y\$'+h[4:])")
{ hdr grafana-secrets; printf '  GF_SECURITY_ADMIN_PASSWORD: %s\n' "$GP"; } > "$tmp/grafana-secrets.yaml"
{ hdr loki-push-creds; printf '  LOKI_USER: %s\n  LOKI_PASSWORD: %s\n' "$LU" "$LP"; } > "$tmp/loki-push-creds.yaml"
{ hdr prometheus-web-creds; printf '  PROM_USER: admin\n  PROM_PASSWORD: %s\n' "$PP"; } > "$tmp/prometheus-web-creds.yaml"
{ hdr loki-htpasswd; printf '  loki-htpasswd: |\n    %s:%s\n' "$LU" "$AH"; } > "$tmp/loki-htpasswd.yaml"
{ hdr prometheus-web-config; printf '  web.yml: |\n    basic_auth_users:\n      admin: %s\n' "$BH"; } > "$tmp/prometheus-web-config.yaml"
enc grafana-secrets "$GP"; enc loki-push-creds "$LP"; enc prometheus-web-creds "$PP"; enc loki-htpasswd "$AH"; enc prometheus-web-config "$BH"
echo "Part 5 OK"
