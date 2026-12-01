#!/usr/bin/env bash
ns=kam-bomsai
lim() { kubectl get deploy grafana -n $ns -o jsonpath='{.spec.template.spec.containers[0].resources.limits.memory}' 2>&1; }
echo "== 1. state now =="
echo "tilt procs: $(pgrep -fc '^tilt up')  grafana limit in cluster: $(lim)"
echo "tilt grafana resource update status: $(tilt get uiresource grafana -o jsonpath='{.status.updateStatus}' 2>&1 | head -c 60)"
echo "available MB: $(free -m | awk 'NR==2{print $7}')"
if [ "$(lim)" != "512Mi" ]; then
  echo "== 2. limit still $(lim): triggering grafana only =="
  tilt trigger grafana 2>&1 | head -2
  for i in $(seq 1 18); do [ "$(lim)" = "512Mi" ] && break; sleep 5; done
  echo "grafana limit in cluster after trigger: $(lim) (want 512Mi)"
else echo "== 2. already 512Mi, no trigger =="; fi
echo "== 3. wait for a ready grafana pod =="
for i in $(seq 1 24); do
  gp=$(kubectl get pods -n $ns --sort-by=.metadata.creationTimestamp --no-headers | awk '$1 ~ /^grafana-/ {p=$1} END{print p}')
  r=$(kubectl get pod $gp -n $ns -o jsonpath='{.status.containerStatuses[0].ready}' 2>/dev/null)
  [ "$r" = "true" ] && break; sleep 5
done
kubectl get pod $gp -n $ns --no-headers | awk '{print $1,$2,$3,"restarts="$4}'
echo "== 4. health, memory, datasources =="
kubectl exec -n $ns $gp -- sh -c 'echo "health: $(wget -qO- http://localhost:3000/api/health 2>&1 | head -c 100)"; for f in memory.current memory.peak memory.max; do v=$(cat /sys/fs/cgroup/$f); echo " $f=$((v/1048576))MiB"; done' 2>&1
echo "datasources:"
kubectl exec -n $ns $gp -- sh -c 'a=$(printf "admin:%s" "$GF_SECURITY_ADMIN_PASSWORD" | base64 | tr -d "\n"); wget -S -O /tmp/ds.json --header "Authorization: Basic $a" http://localhost:3000/api/datasources 2>&1 | grep -E "HTTP/|wget:" | head -2; grep -oE "\"name\":\"[A-Za-z]+\"|\"type\":\"[a-z]+\"|\"url\":\"[^\"]+\"" /tmp/ds.json 2>/dev/null | paste -sd" "' 2>&1 | cut -c1-260
echo "== 5. lane still healthy =="
echo "lane pods ready: $(kubectl get pods -n $ns --no-headers | grep -vE 'care-reminder|^(grafana|prometheus|loki|promtail|cadvisor)-' | awk '{split($2,a,"/")} $3=="Running" && a[1]==a[2] && a[1]>0' | wc -l) (want 13)"
echo "available MB: $(free -m | awk 'NR==2{print $7}')"
