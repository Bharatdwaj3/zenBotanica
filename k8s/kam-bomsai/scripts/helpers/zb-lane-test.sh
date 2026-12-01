#!/usr/bin/env bash
ns=kam-bomsai; L="$HOME/lane.sh"
stop() { echo "STOP: $1"; echo "recover with: bash ~/zb-up.sh"; exit 1; }
ready() { kubectl get pods -n $ns --no-headers 2>/dev/null | grep -v care-reminder | awk '{split($2,a,"/")} $3=="Running" && a[1]==a[2] && a[1]>0' | wc -l; }
nonzero() { kubectl get rollout.argoproj.io,statefulset -n $ns --no-headers -o custom-columns=N:.metadata.name,R:.spec.replicas 2>/dev/null | awk '$2!=0' | wc -l; }
[ -f "$L" ] && [ -f "$HOME/zb-up.sh" ] || stop "lane.sh or zb-up.sh missing"
kubectl get nodes >/dev/null 2>&1 || stop "cluster unreachable"
echo "== 0. before =="
bash "$L" kam-bomsai status 2>&1 | tail -22
echo "ready pods: $(ready) (want 13)  PVC Bound: $(kubectl get pvc -n $ns --no-headers | grep -c Bound) (want 6)"
[ "$(ready)" = "13" ] || stop "lane is not fully up before the test"
echo "== 1. stop tilt (SIGINT, never tilt down) =="
if [ "$(pgrep -fc '^tilt up')" -gt 0 ]; then pkill -INT -f '^tilt up'; for i in $(seq 1 15); do [ "$(pgrep -fc '^tilt up')" = "0" ] && break; sleep 2; done; fi
echo "tilt processes: $(pgrep -fc '^tilt up')  lane.sh pattern matches: $(pgrep -fc 'tilt up')"
[ "$(pgrep -fc 'tilt up')" = "0" ] || stop "tilt still running, not continuing"
echo "ready pods with tilt stopped: $(ready) (pods should keep running)"
echo "== 2. lane.sh off =="
bash "$L" kam-bomsai off 2>&1 | tail -22
for i in $(seq 1 40); do [ "$(ready)" = "0" ] && [ "$(kubectl get pods -n $ns --no-headers | grep -vc care-reminder)" = "0" ] && break; sleep 3; done
echo "workloads with replicas != 0: $(nonzero) (want 0)"
echo "pods left (not care-reminder): $(kubectl get pods -n $ns --no-headers | grep -vc care-reminder) (want 0)"
echo "cronjob suspend: $(kubectl get cronjob tending-care-reminder -n $ns -o jsonpath='{.spec.suspend}') (want true)"
echo "PVC Bound: $(kubectl get pvc -n $ns --no-headers | grep -c Bound) (want 6)"
echo "snapshot: $(ls -l --time-style=+%F_%T ~/lane-state/kam-bomsai.tsv 2>&1 | awk '{print $5" bytes",$6}')  replicas saved: $(awk '{s+=$3} END{print s+0}' ~/lane-state/kam-bomsai.tsv 2>/dev/null)"
echo "== 3. lane.sh on =="
bash "$L" kam-bomsai on 2>&1 | tail -4
echo "== 4. zb-up.sh (tilt restarts and re-applies the overlay) =="
bash "$HOME/zb-up.sh" 2>&1 | tail -3
for i in $(seq 1 90); do [ "$(ready)" = "13" ] && break; sleep 5; done
echo "== 5. after =="
echo "ready pods: $(ready) (want 13) after about $((i*5))s of waiting"
echo "workloads with replicas != 1: $(kubectl get rollout.argoproj.io,statefulset -n $ns --no-headers -o custom-columns=N:.metadata.name,R:.spec.replicas | awk '$2!=1' | wc -l) (want 0)"
echo "PVC Bound: $(kubectl get pvc -n $ns --no-headers | grep -c Bound) (want 6)"
echo "cronjob suspend: $(kubectl get cronjob tending-care-reminder -n $ns -o jsonpath='{.spec.suspend}') (want true)"
echo "forwards: 9001=$(curl -s -m 4 -o /dev/null -w %{http_code} http://127.0.0.1:9001/) 9010=$(curl -s -m 4 -o /dev/null -w %{http_code} http://127.0.0.1:9010/) ingress=$(curl -s -m 4 -o /dev/null -w %{http_code} -H 'Host: frontend.127.0.0.1.sslip.io' http://127.0.0.1:18080/)"
echo "gardeners db answers: $(echo 'SELECT count(*) FROM "user";' | kubectl exec -i -n $ns gardeners-db-0 -- sh -c 'psql -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-${POSTGRES_USER:-postgres}}" -At' 2>&1 | head -1)"
