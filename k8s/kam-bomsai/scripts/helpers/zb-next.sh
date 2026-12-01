#!/usr/bin/env bash
set -o pipefail
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"; ns=kam-bomsai; cd "$N" || exit 1
stop() { echo "STOP: $1"; exit 1; }
mem() { free -m | awk 'NR==2{print $7}'; }
echo "== 0. the one promtail error/401 line (masked) =="
grep -iE 'level=error|401|unauthor' "$D/promtail-tail.txt" | sed -E 's#(://[^:/ ]+:)[^@ ]*@#\1<pw>@#g' | cut -c1-170 | head -3
echo "== 1. push the commits =="
git fetch -q origin
echo "behind: $(git rev-list --count HEAD..origin/main)  ahead: $(git rev-list --count origin/main..HEAD)"
[ "$(git rev-list --count HEAD..origin/main)" = 0 ] || stop "origin has new commits, not pushing"
lit=$(git diff origin/main..HEAD | grep '^+' | grep -cE '://[^:$ ]+:[^$@ ]{6,}@')
echo "literal-password URLs in the added lines: $lit (want 0)"; [ "$lit" = 0 ] || stop "a literal credential is in the commits, not pushing"
git push origin main 2>&1 | tail -2
echo "== 2. leftover credential-looking ConfigMaps (names only) =="
for cm in $(kubectl get cm -n $ns -o name); do
  c=$(kubectl get $cm -n $ns -o json | jq -r '[.data//{}|to_entries[].value]|join("\n")' | grep -cE '://[^:$ ]+:[^$@ ]{6,}@|basicAuthPassword: [A-Za-z0-9]{6,}')
  [ "$c" != 0 ] && echo "$cm: $c credential-looking lines"
done; echo "(scan done)"
echo "== 3. cadvisor, on its own =="
echo "available MB before: $(mem)"
tilt trigger cadvisor 2>&1 | head -1
for i in $(seq 1 25); do s=$(tilt get uiresource cadvisor -o jsonpath='{.status.updateStatus}' 2>/dev/null); { [ "$s" = ok ] || [ "$s" = error ]; } && break; sleep 3; done
echo "tilt update status: $s"
kubectl rollout status deployment/cadvisor -n $ns --timeout=120s 2>&1 | tail -1
echo "pod: $(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^cadvisor-/ {print $1,$2,$3,"restarts="$4}')  available MB: $(mem)"
echo "waiting 60s for a scrape"; sleep 60
kubectl port-forward -n $ns svc/prometheus 17090:7090 >/dev/null 2>&1 & pf=$!; sleep 3
pu=$(kubectl get secret prometheus-web-creds -n $ns -o jsonpath='{.data.PROM_USER}' | base64 -d); pw=$(kubectl get secret prometheus-web-creds -n $ns -o jsonpath='{.data.PROM_PASSWORD}' | base64 -d)
pq() { printf 'user = "%s:%s"\n' "$pu" "$pw" | curl -s -m 25 -K - "$@"; }
c=$(pq -o "$D/targets.json" -w '%{http_code}' http://127.0.0.1:17090/api/v1/targets); echo "prometheus targets call: http $c"
[ "$c" = 200 ] && jq -r '.data.activeTargets[]|"target \(.labels.job): \(.health) \((.lastError//"")[0:90])"' "$D/targets.json"
c=$(pq -G -o "$D/series.json" -w '%{http_code}' --data-urlencode 'match[]=container_memory_working_set_bytes' http://127.0.0.1:17090/api/v1/series); echo "series call: http $c"
if [ "$c" = 200 ]; then
  echo "memory series: $(jq '.data|length' "$D/series.json")"
  echo "label names present: $(jq -r '[.data[]|keys[]]|unique|join(",")' "$D/series.json" | cut -c1-300)"
  echo "series for kam-bomsai pods: $(jq '[.data[]|select(.namespace=="kam-bomsai" or .container_label_io_kubernetes_pod_namespace=="kam-bomsai")]|length' "$D/series.json")"
fi
kill $pf 2>/dev/null; unset pu pw
echo "== 4. summary =="
echo "available MB: $(mem)  tilt procs: $(pgrep -fc '^tilt up')  unpushed commits: $(git rev-list --count origin/main..HEAD)"
