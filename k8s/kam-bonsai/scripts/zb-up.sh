#!/usr/bin/env bash
D="$HOME/.cache/botany-tilt"; N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; mkdir -p "$D"
log(){ echo "$(date +%T) $*"; }
exec 9>"$D/zb-up.lock"; flock -n 9 || { log "zb-up already running, nothing to do"; exit 0; }
for i in $(seq 1 180); do kubectl get nodes --request-timeout=5s >/dev/null 2>&1 && break; sleep 5; done
kubectl get nodes --request-timeout=5s >/dev/null 2>&1 || { log "cluster unreachable after 15 min (Docker Desktop up?)"; exit 1; }
if [ "$(pgrep -fc '^tilt up')" -eq 0 ]; then
  printf '{"auths":{}}\n' > "$D/config.json"; [ -f "$D/tilt.log" ] && cp "$D/tilt.log" "$D/tilt.$(date +%m%d-%H%M).log"
  cd "$N" && setsid -f env DOCKER_CONFIG="$D" tilt up --stream=true > "$D/tilt.log" 2>&1 < /dev/null 9>&-; log "tilt started"
fi
for i in $(seq 1 60); do [ "$(tilt get uiresource grove -o jsonpath='{.status.runtimeStatus}' 2>/dev/null)" = "ok" ] && break; sleep 5; done
if [ "$(curl -s -m 4 -o /dev/null -w %{http_code} -H 'Host: frontend.127.0.0.1.sslip.io' http://127.0.0.1:18080/)" = "000" ]; then
  setsid -f kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 18080:80 > "$D/pf.log" 2>&1 < /dev/null 9>&-; sleep 4
fi
log "tilt=$(pgrep -fc '^tilt up') grove9001=$(curl -s -m 4 -o /dev/null -w %{http_code} http://127.0.0.1:9001/) frontend9010=$(curl -s -m 4 -o /dev/null -w %{http_code} http://127.0.0.1:9010/) ingress18080=$(curl -s -m 4 -o /dev/null -w %{http_code} -H 'Host: frontend.127.0.0.1.sslip.io' http://127.0.0.1:18080/)"
