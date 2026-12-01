cd "${REDASH_DIR:-/mnt/c/Users/Jay/redash}" || { echo "STOP: no clone"; exit 1; }
D="$HOME/.cache/botany-tilt"; O=k8s/kam-bomsai/observability
stop() { echo "STOP: $1"; exit 1; }
echo "dirty files: $(git status --short | wc -l)"; [ "$(git status --short | wc -l)" = "0" ] || stop "clone not clean"
[ ! -e "$O" ] || stop "$O already exists"
for t in openssl sops python3 shred kubectl; do command -v $t >/dev/null || stop "missing $t"; done
python3 -c "import bcrypt" 2>/dev/null || stop "python bcrypt missing"
[ -f k8s/observability/kustomization.yaml ] || stop "k8s/observability missing"
ds=k8s/observability/grafana-datasources.yml
val() { grep -E "^[[:space:]]*$1:" "$ds" | sed -E 's/^[^:]*:[[:space:]]*//' | tr -d "\"'"; }
ref() { printf '%s' "$1" | sed -E 's/^\$(__env\{|\{)?([A-Za-z0-9_]+).*/\2/'; }
show() { case "$1" in '$'*) printf '%s' "$1";; *) printf '<literal, hidden>';; esac; }
lu=$(val basicAuthUser | sed -n 1p); pu=$(val basicAuthUser | sed -n 2p)
lp=$(val basicAuthPassword | sed -n 1p); pp=$(val basicAuthPassword | sed -n 2p)
echo "datasource 1: user=$(show "$lu") password=$(show "$lp")"
echo "datasource 2: user=$(show "$pu") password=$(show "$pp")"
[ -n "$lp" ] && [ -n "$pp" ] && [ -n "$lu" ] && [ -n "$pu" ] || stop "could not read the datasource credentials"
case "$lp" in '$'*) ;; *) stop "datasource 1 holds a literal password";; esac
case "$pp" in '$'*) ;; *) stop "datasource 2 holds a literal password";; esac
[ "$(ref "$lp")" = "LOKI_PASSWORD" ] || stop "datasource 1 password variable is $(ref "$lp"), expected LOKI_PASSWORD"
[ "$(ref "$pp")" = "PROM_PASSWORD" ] || stop "datasource 2 password variable is $(ref "$pp"), expected PROM_PASSWORD"
case "$lu" in '$'*) [ "$(ref "$lu")" = "LOKI_USER" ] || stop "datasource 1 user variable is $(ref "$lu")"; LU=lokiuser; echo "loki user: from LOKI_USER";; *) LU="$lu"; echo "loki user: literal";; esac
case "$pu" in '$'*) [ "$(ref "$pu")" = "PROM_USER" ] || stop "datasource 2 user variable is $(ref "$pu")"; echo "prometheus user: from PROM_USER";; *) [ "$pu" = "admin" ] || stop "datasource 2 user is a literal other than admin"; echo "prometheus user: literal admin";; esac
R0=$(kubectl kustomize k8s/observability 2>&1) || stop "base does not render: $(echo "$R0" | head -2 | cut -c1-160)"
BM=$(echo "$R0" | grep -c 'memory:'); BD=$(echo "$R0" | grep -c '^kind: Deployment$')
printf 'LU=%s\nBM=%s\nBD=%s\n' "$LU" "$BM" "$BD" > "$D/obs.env"
echo "base: memory lines=$BM Deployments=$BD. Part 1 OK"
