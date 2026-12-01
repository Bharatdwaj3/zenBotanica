#!/usr/bin/env bash
ns=kam-bomsai
gp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^grafana-/ {print $1; exit}')
pp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^prometheus-/ {print $1; exit}')
echo "== grafana restarts: reason, exit code, timing =="
kubectl get pod $gp -n $ns -o jsonpath='created={.metadata.creationTimestamp} restarts={.status.containerStatuses[0].restartCount} last={.status.containerStatuses[0].lastState.terminated.reason} exit={.status.containerStatuses[0].lastState.terminated.exitCode} finished={.status.containerStatuses[0].lastState.terminated.finishedAt}{"\n"}'
echo "grafana events (last 5):"; kubectl get events -n $ns --field-selector involvedObject.name=$gp --sort-by=.lastTimestamp --no-headers 2>/dev/null | tail -5 | cut -c1-170
echo "== prometheus restarts =="
kubectl get pod $pp -n $ns -o jsonpath='created={.metadata.creationTimestamp} restarts={.status.containerStatuses[0].restartCount} last={.status.containerStatuses[0].lastState.terminated.reason} exit={.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
echo "== prometheus scrape targets (job, health only) =="
kubectl exec -n $ns $pp -- sh -c 'a=$(printf "admin:%s" "$(cat /etc/prometheus/self-scrape-password)" | base64 | tr -d "\n"); wget -qO- --header "Authorization: Basic $a" http://localhost:9090/api/v1/targets' 2>&1 | grep -oE '"job":"[a-z]+"|"health":"[a-z]+"|"lastError":"[^"]{0,80}' | paste -sd' ' | cut -c1-300
echo "== grafana datasources (names and types only) =="
kubectl exec -n $ns $gp -- sh -c 'a=$(printf "admin:%s" "$GF_SECURITY_ADMIN_PASSWORD" | base64 | tr -d "\n"); wget -qO- --header "Authorization: Basic $a" http://localhost:3000/api/datasources' 2>&1 | grep -oE '"name":"[A-Za-z]+"|"type":"[a-z]+"' | paste -sd' ' | cut -c1-200
echo "== tilt =="; echo "procs: $(pgrep -fc '^tilt up')"
