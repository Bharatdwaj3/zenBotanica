#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; cd "$N" || exit 1
ns=kam-bomsai
stop() { echo "STOP: $1"; exit 1; }
mem() { free -m | awk 'NR==2{print $7}'; }
git log -4 --format=%s | grep -q "align loki user and password secrets" || stop "commits not found, run script 4"
[ "$(pgrep -fc '^tilt up')" -ge 1 ] || stop "tilt not running, run bash ~/zb-up.sh"
echo "memory available before: $(mem) MB"; [ "$(mem)" -ge 900 ] || stop "under 900 MB available"
echo "== apply through tilt =="
tilt trigger promtail >/dev/null 2>&1; tilt trigger grafana >/dev/null 2>&1
for i in $(seq 1 30); do
  g=$(kubectl get deploy grafana -n $ns -o jsonpath='{.spec.template.spec.containers[0].env[*].name}' 2>/dev/null | grep -c LOKI_USER)
  p=$(kubectl get deploy promtail -n $ns -o jsonpath='{.spec.template.spec.containers[0].env[*].name}' 2>/dev/null | grep -c LOKI_USER)
  [ "$g" = 1 ] && [ "$p" = 1 ] && break; sleep 5
done
echo "live env present: grafana=$g promtail=$p (want 1 1)"
kubectl rollout status deploy/grafana -n $ns --timeout=150s 2>&1 | tail -1
kubectl rollout status deploy/promtail -n $ns --timeout=150s 2>&1 | tail -1
sleep 20
echo "== checks =="
kubectl port-forward -n $ns deploy/grafana 3300:3000 >/dev/null 2>&1 & pf=$!; trap "kill $pf 2>/dev/null" EXIT; sleep 4
P=$(kubectl get secret grafana-secrets -n $ns -o jsonpath="{.data.GF_SECURITY_ADMIN_PASSWORD}" | base64 -d); G="http://127.0.0.1:3300"; A="admin:$P"
for n in Loki Prometheus; do
  u=$(curl -s -m 8 -u "$A" $G/api/datasources | jq -r ".[] | select(.name==\"$n\") | .uid")
  echo " $n health: $(curl -s -m 15 -u "$A" $G/api/datasources/uid/$u/health | jq -c '{status,message}' | cut -c1-110)"
  [ "$n" = "Loki" ] && echo " Loki labels: $(curl -s -m 15 -u "$A" $G/api/datasources/uid/$u/resources/labels | jq -c '.data' | cut -c1-120)"
done
echo " promtail log lines with 401/unauthorized/error (last 60): $(kubectl logs deploy/promtail -n $ns --tail=60 2>&1 | grep -ciE '401|unauthor|error') (want 0)"
echo " lane pods ready: $(kubectl get pods -n $ns --no-headers | grep -vE 'care-reminder|^(grafana|prometheus|loki|promtail|cadvisor)-' | awk '{split($2,a,"/")} $3=="Running" && a[1]==a[2] && a[1]>0' | wc -l) (want 13)"
echo " memory available after: $(mem) MB"
echo "RESULT: paste this output; nothing has been pushed"
