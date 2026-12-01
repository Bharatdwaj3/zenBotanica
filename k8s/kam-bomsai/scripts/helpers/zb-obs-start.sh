#!/usr/bin/env bash
cd "${REDASH_DIR:-/mnt/c/Users/Jay/redash}" || exit 1
ns=kam-bomsai
stop() { echo "STOP: $1"; exit 1; }
mem() { free -m | awk 'NR==2{print $7}'; }

echo "== 1. preconditions =="
kubectl get nodes >/dev/null 2>&1 || stop "cluster unreachable"
[ "$(pgrep -fc '^tilt up')" -ge 1 ] || stop "tilt not running, run bash ~/zb-up.sh"
n=$(kubectl get secret -n $ns --no-headers | awk '$1 ~ /^(grafana-secrets|loki-htpasswd|loki-push-creds|prometheus-web-config|prometheus-web-creds)$/' | wc -l)
echo "observability secrets: $n (want 5)"; [ "$n" = "5" ] || stop "secrets missing"
echo "memory available before: $(mem) MB"
[ "$(mem)" -ge 1200 ] || stop "under 1200 MB available"

echo "== 2. commit the hook-in (only if not yet committed) =="
mod=$(git status --short | grep -c '^ M \(Tiltfile\|k8s/kam-bomsai/kustomization.yaml\)$')
if [ "$mod" = "2" ]; then
  git add Tiltfile k8s/kam-bomsai/kustomization.yaml
  [ "$(git diff --cached --name-only | wc -l)" = "2" ] || stop "expected exactly 2 staged files"
  git commit -q -m "kam-bomsai: hook in observability, secrets loaded, workloads on demand [skip ci]"
  git log -1 --format='%h %s'
  git fetch -q origin
  b=$(git rev-list --count HEAD..origin/main); echo "behind: $b (want 0)"
  if [ "$b" = "0" ]; then git push -q origin main && echo "pushed"; else echo "not pushing"; fi
else
  echo "hook-in already committed or files differ: $(git status --short | tr '\n' ' ')"
fi

echo "== 3. start prometheus and grafana =="
tilt trigger prometheus
tilt trigger grafana
for i in $(seq 1 48); do
  r=$(kubectl get pods -n $ns --no-headers | grep -E '^(prometheus|grafana)-' | awk '{split($2,a,"/")} a[1]==a[2] && $3=="Running"' | wc -l)
  [ "$r" = "2" ] && break; sleep 5
done
echo "ready after about $((i*5))s: $r/2"
kubectl get pods -n $ns --no-headers | grep -E '^(prometheus|grafana)-' | awk '{print " "$1,$2,$3,"restarts="$4}'

echo "== 4. prometheus targets (password never printed) =="
kubectl exec -n $ns deploy/prometheus -c bonsai-prometheus -- sh -c '
a=$(printf "admin:%s" "$(cat /etc/prometheus/self-scrape-password)" | base64 | tr -d "\n")
wget -qO- --header="Authorization: Basic $a" http://localhost:9090/api/v1/targets' 2>&1 \
 | grep -oE '"(job":"[a-z]+|health":"[a-z]+)' | paste - - | sort | uniq -c

echo "== 5. grafana health and datasources =="
kubectl exec -n $ns deploy/grafana -c bonsai-grafana -- sh -c '
wget -qO- http://localhost:3000/api/health | tr -d "\n "; echo
a=$(printf "admin:%s" "$GF_SECURITY_ADMIN_PASSWORD" | base64 | tr -d "\n")
wget -qO- --header="Authorization: Basic $a" http://localhost:3000/api/datasources' 2>&1 \
 | grep -oE '"name":"[A-Za-z]+"|"database":"[a-z]+"|"commit":"[a-z0-9]+"' | sort -u

echo "== 6. via ingress (18080) =="
for h in grafana prometheus; do
  echo " $h $(curl -s -m 6 -o /dev/null -w '%{http_code}' -H "Host: $h.127.0.0.1.sslip.io" http://127.0.0.1:18080/)"
done
echo "== 7. after =="
echo "memory available: $(mem) MB"
echo "lane pods ready: $(kubectl get pods -n $ns --no-headers | grep -vE 'care-reminder|^(grafana|prometheus|loki|promtail|cadvisor)-' | awk '{split($2,a,"/")} $3=="Running" && a[1]==a[2]' | wc -l) (want 13)"
