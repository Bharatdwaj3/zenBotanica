#!/usr/bin/env bash
set -o pipefail
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"; ns=kam-bomsai; cd "$N" || exit 1
O=k8s/kam-bomsai/observability; S=$O/secrets
stop() { echo "STOP: $1"; exit 1; }
mem() { free -m | awk 'NR==2{print $7}'; }
keys() { sops -d --input-type yaml --output-type json "$1" 2>/dev/null | jq -r '[(.stringData//{}),(.data//{})]|add|keys|join(",")'; }
has() { echo "$1" | tr ',' '\n' | grep -qx "$2"; }
echo "== 1. preflight (read-only) =="
echo "node: $(kubectl get nodes --no-headers 2>&1 | awk '{print $2}' | head -1)  available MB: $(mem)  tilt procs: $(pgrep -fc '^tilt up')"
pk=$(keys $S/prometheus-web-creds.sops.yaml); gk=$(keys $S/grafana-secrets.sops.yaml)
echo "repo prometheus-web-creds keys: $pk"; echo "repo grafana-secrets keys: $gk"
has "$pk" PROM_USER && has "$pk" PROM_PASSWORD || stop "prometheus-web-creds in the repo lacks PROM_USER or PROM_PASSWORD (grafana env patch needs them). Nothing changed."
has "$gk" GF_SECURITY_ADMIN_PASSWORD || stop "grafana-secrets lacks GF_SECURITY_ADMIN_PASSWORD. Nothing changed."
echo "== 2. commit the two verified changes =="
st=$(git status --short -- $O); echo "$st"
[ "$(echo "$st" | wc -l)" = 3 ] || stop "expected exactly 3 modified files in the observability folder"
git add $O/promtail-config.yml && git commit -q -m "kam-bomsai observability: escape promtail relabel capture for expand-env [skip ci]" || stop "commit 1 failed"
git add $S/loki-push-creds.sops.yaml $S/loki-htpasswd.sops.yaml && git commit -q -m "kam-bomsai observability: rotate loki credentials to plain loki-user with a new shared password [skip ci]" || stop "commit 2 failed"
git log --oneline -2 | cut -c1-100
echo "== 3. start tilt, wait for the new secrets =="
bash ~/zb-up.sh 2>&1 | tail -2
for i in $(seq 1 30); do tilt get uiresource promtail >/dev/null 2>&1 && break; sleep 4; done
for i in $(seq 1 30); do cu=$(kubectl get secret loki-push-creds -n $ns -o jsonpath='{.data.LOKI_USER}' 2>/dev/null | base64 -d 2>/dev/null); [ "$cu" = loki-user ] && break; sleep 4; done
hu=$(kubectl get secret loki-htpasswd -n $ns -o json | jq -r '.data|to_entries[0].value' | base64 -d | cut -d: -f1)
echo "cluster push user: [$cu]  htpasswd user: [$hu]"
[ "$cu" = loki-user ] && [ "$hu" = loki-user ] || stop "new secrets not in the cluster yet, see: tail -n 30 $D/tilt.log"
roll() {
  kubectl rollout restart deployment/$1 -n $ns >/dev/null && kubectl rollout status deployment/$1 -n $ns --timeout=180s 2>&1 | tail -1
  echo "  available MB: $(mem)"; [ "$(mem)" -gt 700 ] || stop "memory under 700 MB after $1, rest not restarted"
}
apply() {
  tilt trigger $1 2>&1 | head -1
  for i in $(seq 1 25); do s=$(tilt get uiresource $1 -o jsonpath='{.status.updateStatus}' 2>/dev/null); { [ "$s" = ok ] || [ "$s" = error ]; } && break; sleep 3; done
  echo "  tilt update status for $1: $s"
}
echo "== 4. apply and restart, one at a time =="
echo "loki:"; roll loki
echo "promtail:"; apply promtail; roll promtail
echo "grafana:"; apply grafana; roll grafana
echo "== 5. loki auth with the live credentials =="
kubectl port-forward -n $ns svc/loki 17010:7010 >/dev/null 2>&1 & pf=$!; sleep 3
u=$(kubectl get secret loki-push-creds -n $ns -o jsonpath='{.data.LOKI_USER}' | base64 -d); p=$(kubectl get secret loki-push-creds -n $ns -o jsonpath='{.data.LOKI_PASSWORD}' | base64 -d)
q() { printf 'user = "%s:%s"\n' "$u" "$p" | curl -s -m 20 -K - "$@"; }
echo "with credentials: http $(q -o /dev/null -w '%{http_code}' http://127.0.0.1:17010/loki/api/v1/labels) (want 200)"
echo "without credentials: http $(curl -s -m 10 -o /dev/null -w '%{http_code}' http://127.0.0.1:17010/loki/api/v1/labels) (want 401)"
echo "== 6. promtail (waiting 60s for the first batches) =="
sleep 60
pp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^promtail-/ && $3=="Running" {print $1; exit}')
echo "pod: $(kubectl get pod $pp -n $ns --no-headers | awk '{print $1,$2,$3,"restarts="$4}')  LOKI_USER in pod: [$(kubectl exec -n $ns $pp -- printenv LOKI_USER 2>/dev/null)]"
kubectl logs -n $ns $pp --tail=400 > "$D/promtail-tail.txt" 2>&1
echo "all-wildcard target paths (want 0): $(grep -c 'key="/var/log/pods/\*/\*/\*\.log' "$D/promtail-tail.txt")"
echo "sample target paths:"; grep -o 'key="[^:{]*' "$D/promtail-tail.txt" | sort -u | head -3 | cut -c1-110
echo "promtail error or 401 lines: $(grep -ciE 'level=error|401|unauthor' "$D/promtail-tail.txt")"
lg=$(kubectl logs -n $ns deploy/loki -c loki-nginx --tail=300 2>/dev/null)
echo "loki-nginx: push 204s=$(echo "$lg" | grep -c 'POST /loki/api/v1/push.* 204')  401s=$(echo "$lg" | grep -c ' 401 ')"
echo "== 7. labels: pod vs filename =="
for app in grove tending frontend; do
  c=$(q -G -o "$D/q.json" -w '%{http_code}' --data-urlencode "query={namespace=\"$ns\",pod=~\"$app-.*\"}" --data-urlencode "limit=200" http://127.0.0.1:17010/loki/api/v1/query_range)
  if [ "$c" = 200 ]; then echo "$app: streams $(jq '[.data.result[]]|length' "$D/q.json") lines $(jq '[.data.result[].values[]]|length' "$D/q.json") mislabelled $(jq '[.data.result[].stream|.pod as $p|select(((.filename//"")|contains($p))|not)]|length' "$D/q.json") containers $(jq -r '[.data.result[].stream.container]|unique|join(",")' "$D/q.json")"; else echo "$app: http $c"; fi
done
kill $pf 2>/dev/null; unset u p
echo "== 8. grafana datasources =="
gp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^grafana-/ && $3=="Running" {print $1; exit}')
kubectl get pod $gp -n $ns --no-headers | awk '{print $1,$2,$3,"restarts="$4}'
kubectl exec -n $ns $gp -- sh -c 'a=$(printf "admin:%s" "$GF_SECURITY_ADMIN_PASSWORD" | base64 | tr -d "\n"); wget -q -O /tmp/ds.json --header "Authorization: Basic $a" http://localhost:3000/api/datasources || { echo "datasource list failed"; exit 0; }; for u in $(grep -oE "\"uid\":\"[^\"]+\"" /tmp/ds.json | cut -d\" -f4); do n=$(wget -qO- --header "Authorization: Basic $a" http://localhost:3000/api/datasources/uid/$u | grep -oE "\"name\":\"[^\"]*\"" | head -1); m=$(wget -qO- --header "Authorization: Basic $a" http://localhost:3000/api/datasources/uid/$u/health 2>&1 | grep -oE "\"message\":\"[^\"]*\"" | head -1); echo "$u $n $m"; done' 2>&1 | cut -c1-150
echo "== 9. summary =="
for a in loki promtail grafana prometheus; do p=$(kubectl get pods -n $ns --no-headers | awk -v a="^$a-" '$1 ~ a {print $1; exit}'); echo "$a: restarts [$(kubectl get pod $p -n $ns -o jsonpath='{.status.containerStatuses[*].restartCount}')] last end [$(kubectl get pod $p -n $ns -o jsonpath='{.status.containerStatuses[*].lastState.terminated.reason}')]"; done
echo "available MB: $(mem)  tilt procs: $(pgrep -fc '^tilt up')  unpushed commits: $(git rev-list --count origin/main..HEAD)"
