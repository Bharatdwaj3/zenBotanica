#!/usr/bin/env bash
set -o pipefail
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"; ns=kam-bomsai; cd "$N" || exit 1
O=k8s/kam-bomsai/observability
stop() { echo "STOP: $1"; exit 1; }
cmn() { kubectl get cm -n $ns --no-headers 2>/dev/null | grep -c '^grafana-dashboards-'; }
echo "== 1. commit =="
st=$(git status --short -- $O); echo "$st"
[ "$(echo "$st" | wc -l)" = 5 ] || stop "expected 1 modified and 4 new entries"
git add $O/dashboards/provider.yml $O/dashboards/kam-bomsai-overview.json $O/dashboards-patch-grafana.yaml $O/kustomization.yaml $O/obs.sh $O/README.md || stop "git add failed"
git commit -q -m "kam-bomsai observability: provisioned overview dashboard, obs.sh helper and README [skip ci]" || stop "commit failed"
git log --oneline -1 | cut -c1-100
echo "== 2. make tilt re-read the lane =="
touch Tiltfile
for i in $(seq 1 20); do n=$(cmn); [ "$n" -ge 1 ] && break; sleep 3; done
echo "dashboards ConfigMap in cluster: $n"
if [ "$n" -lt 1 ]; then
  echo "tilt did not pick it up, restarting tilt (workloads stay)"; pkill -INT -f '^tilt up'; sleep 8; bash ~/zb-up.sh 2>&1 | tail -1
  for i in $(seq 1 30); do n=$(cmn); [ "$n" -ge 1 ] && break; sleep 4; done
  [ "$n" -ge 1 ] || stop "ConfigMap still missing, see: tail -n 30 $D/tilt.log"
fi
echo "== 3. apply grafana and wait =="
tilt trigger grafana 2>&1 | head -1
for i in $(seq 1 30); do v=$(kubectl get deploy grafana -n $ns -o jsonpath='{.spec.template.spec.volumes[*].name}'); case "$v" in *grafana-dashboards*) break;; esac; sleep 3; done
echo "grafana deployment volumes: $v"
case "$v" in *grafana-dashboards*) ;; *) stop "tilt did not apply the new grafana spec, see: tail -n 30 $D/tilt.log";; esac
kubectl rollout status deployment/grafana -n $ns --timeout=180s 2>&1 | tail -1
echo "available MB: $(free -m | awk 'NR==2{print $7}')"
echo "== 4. did grafana load the dashboard? =="
sleep 25
gp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^grafana-/ && $3=="Running" {print $1; exit}')
kubectl get pod $gp -n $ns --no-headers | awk '{print $1,$2,$3,"restarts="$4}'
echo "files in the dashboards folder:"; kubectl exec -n $ns $gp -- sh -c 'ls /etc/grafana/provisioning/dashboards 2>&1 | head -5'
echo "grafana search:"
kubectl exec -n $ns $gp -- sh -c 'a=$(printf "admin:%s" "$GF_SECURITY_ADMIN_PASSWORD" | base64 | tr -d "\n"); wget -qO- --header "Authorization: Basic $a" "http://localhost:3000/api/search?query=kam-bomsai" | grep -oE "\"(title|uid|folderTitle|type)\":\"[^\"]*\"" | paste -sd" "' 2>&1 | cut -c1-250
echo "dashboard log lines (last 4):"
kubectl logs -n $ns $gp --tail=400 2>/dev/null | grep -i dashboard | grep -iE 'provision|error|fail' | tail -4 | cut -c1-200
echo "== 5. stack =="
bash $O/obs.sh status
echo "unpushed commits: $(git rev-list --count origin/main..HEAD)"
