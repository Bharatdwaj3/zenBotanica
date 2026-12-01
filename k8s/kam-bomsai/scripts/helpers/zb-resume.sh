#!/usr/bin/env bash
ns=kam-bomsai; N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"
kubectl get nodes >/dev/null 2>&1 || { echo "STOP: cluster unreachable"; exit 1; }
[ -d "$N/.git" ] || { echo "STOP: $N missing"; exit 1; }
zb_gp() { kubectl get pods -n $ns --sort-by=.metadata.creationTimestamp --no-headers | awk '$1 ~ /^grove-[a-f0-9]+-/ && $1 !~ /-db-/ {p=$1} END{print p}'; }
echo "== 1. tilt from the clone =="
if [ "$(pgrep -fc '^tilt up')" -ne 0 ]; then echo "tilt already running: $(for p in $(pgrep -f '^tilt up'); do readlink /proc/$p/cwd; done)"; else
  printf '{"auths":{}}\n' > "$D/config.json"
  [ -f "$D/tilt.log" ] && cp "$D/tilt.log" "$D/tilt.$(date +%m%d-%H%M).log"
  cd "$N" && nohup env DOCKER_CONFIG="$D" tilt up --stream=true > "$D/tilt.log" 2>&1 < /dev/null &
  echo "tilt started"
fi
for i in $(seq 1 96); do
  s=$(tilt get uiresource grove -o jsonpath='{.status.runtimeStatus}' 2>/dev/null)
  [ "$s" = "ok" ] && break; sleep 5
done
echo "grove runtimeStatus='$s' after about $((i*5))s"
for p in $(pgrep -f '^tilt up'); do echo "tilt cwd: $(readlink /proc/$p/cwd)"; done
echo "== 2. ingress forward =="
c=$(curl -s -m 4 -o /dev/null -w '%{http_code}' -H 'Host: frontend.127.0.0.1.sslip.io' http://127.0.0.1:18080/)
if [ "$c" = "000" ]; then
  nohup kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 18080:80 > "$D/pf.log" 2>&1 < /dev/null &
  sleep 4; c=$(curl -s -m 4 -o /dev/null -w '%{http_code}' -H 'Host: frontend.127.0.0.1.sslip.io' http://127.0.0.1:18080/)
fi
echo "18080 frontend: $c"
echo "== 3. live_update test (content write inside the clone) =="
cd "$N" || exit 1
p0=$(zb_gp); echo "before: pod=$p0"
stamp="livecheck $(date +%s)"; printf '%s\n' "$stamp" > grove/livecheck.bak
t0=$(date +%s); got=no
for i in $(seq 1 15); do
  v=$(kubectl exec -n $ns "$(zb_gp)" -- cat /app/livecheck.bak 2>/dev/null)
  if [ "$v" = "$stamp" ]; then got=yes; break; fi
  sleep 3
done
echo "synced into the pod with the new content: $got (after about $(( $(date +%s) - t0 ))s)"
echo "after: pod=$(zb_gp) (same pod name = no rebuild)"
echo "tilt log lines about grove since the write:"; tail -n 40 "$D/tilt.log" | grep -E 'grove' | grep -vE 'kube-probe|GET /' | cut -c1-160 | tail -5
echo "clone git status lines: $(git status --short | wc -l)"
echo "== 4. git credential manager (read-only) =="
ls "/mnt/c/Program Files/Git/mingw64/bin/" 2>/dev/null | grep -i credential
ls "/mnt/c/Program Files/Git/mingw64/libexec/git-core/" 2>/dev/null | grep -i credential
