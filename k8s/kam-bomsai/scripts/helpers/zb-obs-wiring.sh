#!/usr/bin/env bash
ns=kam-bomsai
gp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^grafana-/ {print $1; exit}')
pp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^prometheus-/ {print $1; exit}')
echo "== 1. memory limits as applied =="
kubectl get deploy -n $ns -o jsonpath='{range .items[*]}{.metadata.name}{" "}{range .spec.template.spec.containers[*]}{.name}={.resources.limits.memory}{" "}{end}{"\n"}{end}' | grep -E '^(grafana|prometheus|loki|promtail|cadvisor) '
echo "== 2. real memory use inside the pods (cgroup) =="
for p in $gp $pp; do echo "-- $p"; kubectl exec -n $ns $p -- sh -c 'for f in memory.current memory.peak memory.max; do v=$(cat /sys/fs/cgroup/$f 2>/dev/null); case "$v" in ""|max) echo " $f=${v:-n/a}";; *) echo " $f=$((v/1048576))MiB";; esac; done' 2>&1; done
echo "== 3. grafana api =="
kubectl exec -n $ns $gp -- sh -c 'command -v wget curl | head -2; echo "health: $(wget -qO- http://localhost:3000/api/health 2>&1 | head -c 120)"; a=$(printf "admin:%s" "$GF_SECURITY_ADMIN_PASSWORD" | base64 | tr -d "\n"); echo "datasources call:"; wget -S -O /tmp/ds.json --header "Authorization: Basic $a" http://localhost:3000/api/datasources 2>&1 | grep -E "HTTP/|wget:|not found" | head -3; echo "names/types/urls:"; grep -oE "\"name\":\"[A-Za-z]+\"|\"type\":\"[a-z]+\"|\"url\":\"[^\"]+\"" /tmp/ds.json 2>/dev/null | paste -sd" "' 2>&1 | cut -c1-260
echo "grafana log lines about provisioning/datasources/errors (masked):"
kubectl logs -n $ns $gp --tail=400 2>&1 | grep -iE 'provision|datasource|level=error|level=fatal' | sed -E 's#(://[^:]+:)[^@]*@#\1<pw>@#g; s/(pass(word)?|token|secret)=[^ ]*/\1=<hidden>/Ig' | tail -6 | cut -c1-190
echo "(end)"
echo "== 4. prometheus targets in full =="
kubectl exec -n $ns $pp -- sh -c 'a=$(printf "admin:%s" "$(cat /etc/prometheus/self-scrape-password)" | base64 | tr -d "\n"); wget -qO- --header "Authorization: Basic $a" http://localhost:9090/api/v1/targets' 2>&1 | grep -oE '"scrapeUrl":"[^"]*"|"health":"[a-z]+"|"lastError":"[^"]{0,110}' | paste -sd' ' | cut -c1-420
echo "== 5. service endpoints (none = pod not running) =="
for s in grafana prometheus loki promtail cadvisor; do echo " $s: $(kubectl get endpoints $s -n $ns --no-headers 2>/dev/null | awk '{print $2}')"; done
echo "== 6. ingress through the 18080 forward =="
c=$(curl -s -m 4 -o /dev/null -w '%{http_code}' -H 'Host: frontend.127.0.0.1.sslip.io' http://127.0.0.1:18080/)
if [ "$c" = "000" ]; then echo " forward down (run: bash ~/zb-up.sh), route test skipped"; else
echo " grafana /api/health: $(curl -s -m 6 -o /dev/null -w '%{http_code}' -H 'Host: grafana.127.0.0.1.sslip.io' http://127.0.0.1:18080/api/health) (want 200)"
echo " prometheus /-/healthy without credentials: $(curl -s -m 6 -o /dev/null -w '%{http_code}' -H 'Host: prometheus.127.0.0.1.sslip.io' http://127.0.0.1:18080/-/healthy) (want 401, auth enforced)"
fi
echo "== 7. node =="; free -m | awk 'NR==2{print " used:",$3,"available:",$7}'; echo " tilt procs: $(pgrep -fc '^tilt up')"
