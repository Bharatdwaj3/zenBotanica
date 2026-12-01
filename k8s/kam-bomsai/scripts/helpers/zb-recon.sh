#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"; ns=kam-bomsai; cd "$N" || exit 1
old=promtail-config-gc5hfh8628
gp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^grafana-/ && $3=="Running" {print $1; exit}')
echo "== 1. cleanup checks =="
echo "workloads referencing the old ConfigMap:"
kubectl get deploy,statefulset,rollout -n $ns -o json 2>/dev/null | jq -r --arg o "$old" '.items[]|select((.spec.template.spec.volumes//[])|map(.configMap.name//"")|index($o))|"  "+.kind+"/"+.metadata.name'
echo "  (end of list)"
echo "lane render still contains it: $(kubectl kustomize k8s/kam-bomsai 2>/dev/null | grep -c "$old") (0 means orphan)"
echo "ConfigMap promtail uses now: $(kubectl get deploy promtail -n $ns -o jsonpath='{.spec.template.spec.volumes[?(@.name=="promtail-claim0")].configMap.name}')"
echo "shared-folder edit: $(git diff --stat -- k8s/observability/promtail-config.yml | tail -1)"
echo "grafana datasources (name, readOnly means provisioned):"
kubectl exec -n $ns $gp -- sh -c 'a=$(printf "admin:%s" "$GF_SECURITY_ADMIN_PASSWORD" | base64 | tr -d "\n"); wget -qO- --header "Authorization: Basic $a" http://localhost:3000/api/datasources | grep -oE "\"name\":\"[^\"]*\"|\"readOnly\":(true|false)" | paste -sd" "' 2>&1 | cut -c1-200
echo "== 2. dashboards: how grafana is mounted =="
kubectl get deploy grafana -n $ns -o json | jq -r '.spec.template.spec as $s | ($s.volumes[]|"volume \(.name): "+(if .configMap then "configmap "+.configMap.name elif .persistentVolumeClaim then "pvc "+.persistentVolumeClaim.claimName elif .secret then "secret "+.secret.secretName else "other" end)), ($s.containers[0].volumeMounts[]|"mount \(.name) -> \(.mountPath)")'
echo "provisioning folders inside the pod:"
kubectl exec -n $ns $gp -- sh -c 'ls -R /etc/grafana/provisioning 2>&1 | head -25'
echo "== 3. cadvisor labels for the dashboard queries =="
kubectl port-forward -n $ns svc/prometheus 17090:7090 >/dev/null 2>&1 & pf=$!; sleep 3
pu=$(kubectl get secret prometheus-web-creds -n $ns -o jsonpath='{.data.PROM_USER}' | base64 -d); pw=$(kubectl get secret prometheus-web-creds -n $ns -o jsonpath='{.data.PROM_PASSWORD}' | base64 -d)
pq() { printf 'user = "%s:%s"\n' "$pu" "$pw" | curl -s -m 25 -K - "$@"; }
c=$(pq -G -o "$D/series.json" -w '%{http_code}' --data-urlencode 'match[]=container_memory_working_set_bytes' http://127.0.0.1:17090/api/v1/series); echo "series call: http $c"
if [ "$c" = 200 ]; then
  echo "useful label names: $(jq -r '[.data[]|keys[]]|unique|map(select(test("namespace|pod|^container$|^name$|image")))|join(",")' "$D/series.json" | cut -c1-300)"
  echo "one sample: $(jq -c '[.data[]|select(.namespace=="kam-bomsai" or .container_label_io_kubernetes_pod_namespace=="kam-bomsai")][0]|{namespace,pod,container,name,pod_l:.container_label_io_kubernetes_pod_name,ctr_l:.container_label_io_kubernetes_container_name}' "$D/series.json" | cut -c1-300)"
fi
c=$(pq -G -o "$D/cpu.json" -w '%{http_code}' --data-urlencode 'query=count(container_cpu_usage_seconds_total{namespace="kam-bomsai"})' http://127.0.0.1:17090/api/v1/query)
echo "cpu series with a namespace label: http $c count $(jq -r '.data.result[0].value[1] // "0"' "$D/cpu.json" 2>/dev/null)"
kill $pf 2>/dev/null; unset pu pw
echo "== 4. WSL and Docker startup =="
echo "uptime: $(uptime -p), since $(uptime -s)"
echo "--- /etc/wsl.conf"; cat /etc/wsl.conf 2>&1 | head -12
echo "--- .wslconfig"; cat /mnt/c/Users/Jay/.wslconfig 2>&1 | head -15
echo "--- wsl version"; wsl.exe --version 2>&1 | tr -d '\r\0' | head -3
echo "systemd: $(systemctl is-system-running 2>&1 | head -1)"
echo "docker: $(docker info --format '{{.OperatingSystem}}' 2>&1 | head -1)  service enabled: $(systemctl is-enabled docker 2>&1 | head -1)"
echo "kind node restart policy: $(docker inspect kind-control-plane --format '{{.HostConfig.RestartPolicy.Name}}' 2>&1 | head -1)"
echo "shell hooks mentioning zb-up: $(grep -ls 'zb-up' ~/.zshrc ~/.zprofile ~/.bashrc ~/.profile 2>/dev/null | paste -sd' ')"
echo "crontab: $(crontab -l 2>&1 | head -2 | paste -sd'|')"
