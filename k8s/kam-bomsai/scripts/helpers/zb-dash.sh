#!/usr/bin/env bash
set -o pipefail
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"; ns=kam-bomsai; cd "$N" || exit 1
O=k8s/kam-bomsai/observability; K=$O/kustomization.yaml; J=$O/dashboards/kam-bomsai-overview.json
ts=$(date +%Y%m%d-%H%M%S)
stop() { echo "STOP: $1"; exit 1; }
echo "== 1. preconditions =="
echo "uncommitted changes in the folder: $(git status --short -- $O | wc -l) (want 0)"; [ -z "$(git status --short -- $O)" ] || stop "folder has uncommitted changes"
for f in $O/dashboards $O/dashboards-patch-grafana.yaml $O/obs.sh $O/README.md; do [ ! -e $f ] || stop "$f already exists"; done
[ "$(grep -cF '  - path: env-patch-promtail.yaml' $K)" = 1 ] && [ "$(grep -cF '      - promtail-config.yml' $K)" = 1 ] || stop "kustomization anchors not found exactly once, nothing changed"
[ "$(pgrep -fc '^tilt up')" -ge 1 ] || stop "tilt is not running (bash ~/zb-up.sh)"
kubectl port-forward -n $ns svc/prometheus 17090:7090 >/dev/null 2>&1 & pf1=$!
kubectl port-forward -n $ns svc/loki 17010:7010 >/dev/null 2>&1 & pf2=$!; sleep 3
pu=$(kubectl get secret prometheus-web-creds -n $ns -o jsonpath='{.data.PROM_USER}' | base64 -d); pw=$(kubectl get secret prometheus-web-creds -n $ns -o jsonpath='{.data.PROM_PASSWORD}' | base64 -d)
lu=$(kubectl get secret loki-push-creds -n $ns -o jsonpath='{.data.LOKI_USER}' | base64 -d); lp=$(kubectl get secret loki-push-creds -n $ns -o jsonpath='{.data.LOKI_PASSWORD}' | base64 -d)
pq() { printf 'user = "%s:%s"\n' "$pu" "$pw" | curl -s -m 30 -K - "$@"; }
lq() { printf 'user = "%s:%s"\n' "$lu" "$lp" | curl -s -m 30 -K - "$@"; }
a=$(pq -o /dev/null -w '%{http_code}' 'http://127.0.0.1:17090/api/v1/query?query=up'); b=$(lq -o /dev/null -w '%{http_code}' http://127.0.0.1:17010/loki/api/v1/labels)
echo "prometheus http $a, loki http $b (want 200, 200)"; [ "$a" = 200 ] && [ "$b" = 200 ] || { kill $pf1 $pf2 2>/dev/null; stop "prometheus or loki not reachable (bash $O/obs.sh status after the next step, or run: tilt trigger prometheus / loki)"; }
R0=$(kubectl kustomize k8s/kam-bomsai 2>&1) || stop "lane does not render now"
bcm=$(echo "$R0" | grep -c '^kind: ConfigMap$'); bdep=$(echo "$R0" | grep -c '^kind: Deployment$')
echo "== 2. write the dashboard, provider, patch and kustomization edit =="
mkdir -p $O/dashboards
cat > $O/dashboards/provider.yml <<'EOF'
apiVersion: 1
providers:
  - name: kam-bomsai
    folder: kam-bomsai
    type: file
    disableDeletion: true
    allowUiUpdates: false
    updateIntervalSeconds: 30
    options:
      path: /etc/grafana/provisioning/dashboards
EOF
cat > $O/dashboards-patch-grafana.yaml <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: grafana
spec:
  template:
    spec:
      containers:
        - name: bonsai-grafana
          volumeMounts:
            - name: grafana-dashboards
              mountPath: /etc/grafana/provisioning/dashboards
      volumes:
        - name: grafana-dashboards
          configMap:
            name: grafana-dashboards
EOF
python3 -I - "$J" <<'PY'
import json, sys
NS = "kam-bomsai"
C = 'container_label_io_kubernetes_pod_namespace="%s",container_label_io_kubernetes_container_name!=""' % NS
P = "container_label_io_kubernetes_pod_name"
prom = {"type": "prometheus", "uid": "${ds_prom}"}
loki = {"type": "loki", "uid": "${ds_loki}"}
def ts(i, title, x, y, w, ds, target, unit):
    return {"id": i, "type": "timeseries", "title": title, "datasource": ds,
            "gridPos": {"h": 8, "w": w, "x": x, "y": y},
            "fieldConfig": {"defaults": {"unit": unit, "custom": {"lineWidth": 1, "fillOpacity": 10}}, "overrides": []},
            "options": {"legend": {"displayMode": "table", "placement": "bottom", "calcs": ["lastNotNull", "max"]}, "tooltip": {"mode": "multi", "sort": "desc"}},
            "targets": [dict(target, refId="A", datasource=ds)]}
mem = ts(1, "Memory by pod (working set)", 0, 0, 12, prom, {"expr": "sum by (%s) (container_memory_working_set_bytes{%s})" % (P, C), "legendFormat": "{{%s}}" % P}, "bytes")
cpu = ts(2, "CPU by pod (cores)", 12, 0, 12, prom, {"expr": "sum by (%s) (rate(container_cpu_usage_seconds_total{%s}[2m]))" % (P, C), "legendFormat": "{{%s}}" % P}, "short")
vol = ts(3, "Log lines per pod (5m)", 0, 8, 24, loki, {"expr": 'sum by (pod) (count_over_time({namespace="%s"}[5m]))' % NS, "queryType": "range", "legendFormat": "{{pod}}"}, "short")
logs = {"id": 4, "type": "logs", "title": "Logs (type in the search box at the top to filter)", "datasource": loki,
        "gridPos": {"h": 12, "w": 24, "x": 0, "y": 16},
        "options": {"showTime": True, "wrapLogMessage": True, "sortOrder": "Descending", "enableLogDetails": True},
        "targets": [{"refId": "A", "datasource": loki, "expr": '{namespace="%s"} |~ "(?i)$search"' % NS, "queryType": "range", "maxLines": 200}]}
dash = {"uid": "kam-bomsai-overview", "title": "kam-bomsai overview", "tags": ["kam-bomsai", "provisioned"],
        "timezone": "browser", "schemaVersion": 39, "version": 1, "editable": False, "refresh": "30s",
        "time": {"from": "now-1h", "to": "now"},
        "templating": {"list": [
            {"name": "ds_prom", "label": "Prometheus", "type": "datasource", "query": "prometheus", "current": {}, "hide": 0, "refresh": 1},
            {"name": "ds_loki", "label": "Loki", "type": "datasource", "query": "loki", "regex": "/^Loki$/", "current": {}, "hide": 0, "refresh": 1},
            {"name": "search", "label": "search", "type": "textbox", "query": "", "current": {"text": "", "value": ""}, "hide": 0}]},
        "panels": [mem, cpu, vol, logs]}
open(sys.argv[1], "w").write(json.dumps(dash, indent=2) + "\n"); print("dashboard json written")
PY
python3 -I - "$K" <<'PY'
import sys
p = sys.argv[1]; s = open(p, newline='').read()
assert '\r\n' not in s
a1 = "  - path: env-patch-promtail.yaml"; a2 = "      - promtail-config.yml"
assert s.count(a1) == 1 and s.count(a2) == 1
s = s.replace(a1, a1 + "\n  - path: dashboards-patch-grafana.yaml", 1)
s = s.replace(a2, a2 + "\n  - name: grafana-dashboards\n    files:\n      - dashboards/provider.yml\n      - dashboards/kam-bomsai-overview.json", 1)
open(p, 'w', newline='').write(s); print("kustomization edited")
PY
undo() { mkdir -p "$D/dash-failed-$ts"; mv $O/dashboards $O/dashboards-patch-grafana.yaml "$D/dash-failed-$ts/" 2>/dev/null; git checkout -- $K; kill $pf1 $pf2 2>/dev/null; echo "files moved to $D/dash-failed-$ts, kustomization restored"; git status --short -- $O; exit 1; }
echo "== 3. render and server dry run (nothing applied) =="
r=$(kubectl kustomize k8s/kam-bomsai 2>&1); rc=$?
cm=$(echo "$r" | grep -c '^kind: ConfigMap$'); dep=$(echo "$r" | grep -c '^kind: Deployment$')
mt=$(echo "$r" | grep -c 'mountPath: /etc/grafana/provisioning/dashboards'); nm=$(echo "$r" | grep -cE '^ +name: grafana-dashboards-[a-z0-9]+$')
echo "render exit=$rc ConfigMaps=$cm (want $((bcm+1))) Deployments=$dep (want $bdep) dashboard mounts=$mt (want 1) hashed refs=$nm (want 2)"
ok=1; [ "$rc" = 0 ] && [ "$cm" = "$((bcm+1))" ] && [ "$dep" = "$bdep" ] && [ "$mt" = 1 ] && [ "$nm" -ge 2 ] || ok=0
derr=""; [ "$ok" = 1 ] && { derr=$(echo "$r" | kubectl apply --dry-run=server -f - 2>&1 | grep -viE ' (configured|unchanged|created)( \(server dry run\))?$' | head -4); [ -z "$derr" ] || ok=0; }
[ "$ok" = 1 ] || { echo "render or dry run failed"; [ -n "$derr" ] && echo "$derr"; undo; }
echo "render and server dry run OK"
echo "== 4. every dashboard query against live data =="
okq=1
while IFS= read -r e; do
  n=$(pq -G --data-urlencode "query=$e" http://127.0.0.1:17090/api/v1/query | jq -r '.data.result|length' 2>/dev/null)
  echo "  prometheus: ${n:-error} series  <- $(echo "$e" | cut -c1-80)"; [ "${n:-0}" -gt 0 ] 2>/dev/null || okq=0
done < <(jq -r '.panels[]|select(.datasource.type=="prometheus")|.targets[].expr' "$J")
while IFS= read -r e; do
  e=${e//\$search/}
  n=$(lq -G --data-urlencode "query=$e" --data-urlencode "limit=5" http://127.0.0.1:17010/loki/api/v1/query_range | jq -r '.data.result|length' 2>/dev/null)
  echo "  loki: ${n:-error} streams  <- $(echo "$e" | cut -c1-80)"; [ "${n:-0}" -gt 0 ] 2>/dev/null || okq=0
done < <(jq -r '.panels[]|select(.datasource.type=="loki")|.targets[].expr' "$J")
kill $pf1 $pf2 2>/dev/null; unset pu pw lu lp
[ "$okq" = 1 ] || { echo "a dashboard query returned no data, so nothing is kept"; undo; }
echo "all queries return data"
echo "== 5. helper and README =="
cat > $O/obs.sh <<'OBS'
#!/usr/bin/env bash
# obs: start, stop or check the kam-bomsai observability stack.
# Usage: bash k8s/kam-bomsai/observability/obs.sh status | up | down
ns=kam-bomsai
apps="loki prometheus grafana promtail cadvisor"
mem() { free -m | awk 'NR==2{print $7}'; }
case "${1:-status}" in
  up)
    pgrep -f '^tilt up' >/dev/null || { echo "Tilt is not running. Start it first: bash ~/zb-up.sh"; exit 1; }
    for a in $apps; do
      echo "starting $a"
      kubectl scale deployment/$a -n $ns --replicas=1 >/dev/null
      tilt trigger $a >/dev/null 2>&1
      kubectl rollout status deployment/$a -n $ns --timeout=180s | tail -1
      echo "  available MB: $(mem)"
      [ "$(mem)" -gt 700 ] || { echo "memory is low, stopping here. Run: bash obs.sh down"; exit 1; }
    done
    echo "Grafana: http://grafana.127.0.0.1.sslip.io:18080 (dashboard: kam-bomsai overview)"
    ;;
  down)
    for a in cadvisor promtail grafana prometheus loki; do kubectl scale deployment/$a -n $ns --replicas=0 >/dev/null && echo "stopped $a"; done
    echo "available MB: $(mem)"
    ;;
  status)
    kubectl get pods -n $ns --no-headers | grep -E '^(loki|prometheus|grafana|promtail|cadvisor)-' | awk '{print $1,$2,$3,"restarts="$4}'
    echo "available MB: $(mem)   tilt running: $(pgrep -fc '^tilt up')"
    ;;
  *) echo "usage: bash obs.sh status | up | down"; exit 1;;
esac
OBS
chmod +x $O/obs.sh
cat > $O/README.md <<'RDM'
# kam-bomsai observability

Prometheus (metrics), cAdvisor (container metrics), Loki + Promtail (logs) and Grafana (dashboards).
Everything here is plain files; the lane's Tiltfile loads the secrets and defines the workloads.

## Daily use (run from the repo root, in WSL)
    bash k8s/kam-bomsai/observability/obs.sh status   # what is running, free memory
    bash k8s/kam-bomsai/observability/obs.sh up       # start all five, one at a time, with a memory check
    bash k8s/kam-bomsai/observability/obs.sh down     # stop all five (data and files stay)

Tilt must be running first: `bash ~/zb-up.sh`.
Grafana: http://grafana.127.0.0.1.sslip.io:18080 (user admin; password is in the grafana-secrets secret).
Dashboard: "kam-bomsai overview" in the kam-bomsai folder (memory, CPU, log volume, logs with a search box).

## Where things live
- `kustomization.yaml`        what the lane renders from the shared k8s/observability manifests, plus our patches
- `promtail-config.yml`       which log files Promtail reads (the `$$1` is on purpose: Promtail expands `$` signs)
- `env-patch-*.yaml`          pass the Loki and Prometheus credentials to Promtail and Grafana
- `secrets/*.sops.yaml`       encrypted credentials, applied by Tilt (never edit the cluster copies by hand)
- `dashboards/`               Grafana dashboard JSON and its provider; edit the JSON, commit, then `tilt trigger grafana`

## Good to know
- A fix made only in the cluster is lost at the next Tilt apply. Change the file in git instead.
- Loki keeps logs in /tmp, so logs are lost when the Loki pod restarts. Prometheus and Grafana keep data on 500Mi volumes.
- All five at their limits need about 1.9 GiB; the WSL cap is 6 GB.
RDM
echo "files written"
echo "== 6. result =="
git status --short -- $O; echo "tilt procs: $(pgrep -fc '^tilt up')  cluster untouched"
