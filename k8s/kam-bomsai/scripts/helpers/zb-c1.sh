#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"; cd "$N" || exit 1
F=k8s/kam-bomsai/observability; B=k8s/observability; ns=kam-bomsai
stop() { echo "STOP: $1"; exit 1; }
mem() { free -m | awk 'NR==2{print $7}'; }
has() { awk '/^sops:/{exit} {print}' "$1" | grep -qE "^ +$2:"; }
echo "clone: $(pwd)"; [ "$(git branch --show-current)" = "main" ] || stop "not on main"
kubectl get nodes >/dev/null 2>&1 || stop "cluster unreachable"
[ "$(pgrep -fc '^tilt up')" -ge 1 ] || stop "tilt not running, run bash ~/zb-up.sh"
git fetch -q origin; b=$(git rev-list --count HEAD..origin/main); echo "behind: $b (want 0)"; [ "$b" = "0" ] || stop "behind origin"
[ "$(git diff --cached --name-only | wc -l)" = "0" ] || stop "something already staged"
extra=$(git status --short | grep -vE "^ M ($F/secrets/loki-htpasswd.sops.yaml|$F/secrets/loki-push-creds.sops.yaml|$B/promtail-config.yml)$")
[ -z "$extra" ] || stop "unexpected changes: $extra"
for f in promtail-config.yml env-patch-grafana.yaml env-patch-promtail.yaml; do [ ! -e $F/$f ] || stop "$F/$f already exists"; done
echo "memory available: $(mem) MB"; [ "$(mem)" -ge 900 ] || stop "under 900 MB available"
git show HEAD:$B/promtail-config.yml > "$D/promtail-orig.yml" || stop "cannot read committed promtail config"
pv=$(grep -oE '\$\{[A-Z_]+\}' "$D/promtail-orig.yml" | sort -u | tr '\n' ' ')
echo "promtail vars: $pv"; [ "$pv" = '${LOKI_PASSWORD} ${LOKI_USER} ' ] || stop "unexpected promtail variables"
dv=$(grep -oE '__env\{[A-Z_]+\}' $B/grafana-datasources.yml | sed -E 's/__env\{|\}//g' | sort -u | tr '\n' ' ')
echo "datasource vars: $dv"; [ "$dv" = "LOKI_PASSWORD LOKI_USER PROM_PASSWORD PROM_USER " ] || stop "unexpected datasource variables"
for k in LOKI_USER LOKI_PASSWORD; do has $F/secrets/loki-push-creds.sops.yaml $k || stop "loki-push-creds lacks $k"; done
for k in PROM_USER PROM_PASSWORD; do has $F/secrets/prometheus-web-creds.sops.yaml $k || stop "prometheus-web-creds lacks $k"; done
echo "RESULT: all checks passed, run script 2"
