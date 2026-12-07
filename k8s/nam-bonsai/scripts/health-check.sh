#!/usr/bin/env bash
# nam-bonsai health check (Argo CD + Argo Rollouts stack). Read-only; prints no secret values.
# usage: health-check.sh        (NS=other-namespace to point it elsewhere)
NS="${NS:-nam-bonsai}"
P=0; F=0
ok(){ echo "  OK    $*"; P=$((P+1)); }
fail(){ echo "  FAIL  $*"; F=$((F+1)); }
info(){ echo "  info  $*"; }
fin(){ echo "$P passed, $F failed"; [ "$F" -eq 0 ]; }
echo "== nam-bonsai health (namespace $NS)"
if ! kubectl get ns "$NS" >/dev/null 2>&1; then fail "namespace $NS does not exist (lane not created)"; fin; exit $?; fi

echo "-- argo cd"
if kubectl get ns argocd >/dev/null 2>&1; then
  S=$(kubectl get application nam-bonsai -n argocd -o jsonpath='{.status.sync.status}/{.status.health.status}' 2>/dev/null)
  case "$S" in
    Synced/Healthy) ok "application nam-bonsai Synced/Healthy";;
    "") fail "application nam-bonsai not found in argocd";;
    *) fail "application nam-bonsai is $S";;
  esac
else info "argocd namespace absent (lane not under Argo CD)"; fi

echo "-- workloads"
O=$(kubectl get rollout -n "$NS" -o json 2>/dev/null | python3 -c '
import sys,json
try: d=json.load(sys.stdin)["items"]
except Exception: d=[]
bad=[r["metadata"]["name"]+"="+r.get("status",{}).get("phase","?") for r in d if r.get("status",{}).get("phase")!="Healthy"]
print("%d|%s"%(len(d)," ".join(bad)))')
T=${O%%|*}; BAD=${O#*|}
if [ "${T:-0}" -eq 0 ]; then fail "no rollouts found"; elif [ -z "$BAD" ]; then ok "$T/$T rollouts Healthy"; else fail "rollouts not Healthy: $BAD"; fi
O=$(kubectl get statefulset -n "$NS" -o json 2>/dev/null | python3 -c '
import sys,json
try: d=json.load(sys.stdin)["items"]
except Exception: d=[]
bad=[s["metadata"]["name"]+"=%s/%s"%(s.get("status",{}).get("readyReplicas",0),s["spec"]["replicas"]) for s in d if s.get("status",{}).get("readyReplicas",0)!=s["spec"]["replicas"]]
print("%d|%s"%(len(d)," ".join(bad)))')
T=${O%%|*}; BAD=${O#*|}
if [ "${T:-0}" -eq 0 ]; then fail "no statefulsets found"; elif [ -z "$BAD" ]; then ok "$T/$T statefulsets ready"; else fail "statefulsets not ready: $BAD"; fi
NB=$(kubectl get pvc -n "$NS" -o jsonpath='{range .items[*]}{.metadata.name}={.status.phase} {end}' 2>/dev/null | tr ' ' '\n' | grep -v -e '=Bound$' -e '^$' | tr '\n' ' ')
NP=$(kubectl get pvc -n "$NS" --no-headers 2>/dev/null | wc -l)
if [ "$NP" -eq 0 ]; then fail "no PVCs found"; elif [ -z "$NB" ]; then ok "$NP/$NP PVCs Bound"; else fail "PVCs not Bound: $NB"; fi
BADP=$(kubectl get pods -n "$NS" --no-headers 2>/dev/null | awk '$3!="Running" && $3!="Completed"{printf "%s(%s) ",$1,$3}')
[ -z "$BADP" ] && ok "all pods Running or Completed" || fail "pods not running: $BADP"
RST=$(kubectl get pods -n "$NS" --no-headers 2>/dev/null | awk '$4>5{printf "%s(%s) ",$1,$4}')
[ -z "$RST" ] && info "no pod with more than 5 restarts" || info "restarts > 5: $RST"
kubectl get deploy caddy -n "$NS" -o jsonpath='{.status.readyReplicas}' 2>/dev/null | grep -q 1 && ok "caddy gateway ready" || fail "caddy gateway not ready"
SUSP=$(kubectl get cronjob -n "$NS" -o jsonpath='{range .items[*]}{.metadata.name}={.spec.suspend} {end}' 2>/dev/null)
[ -n "$SUSP" ] && info "cronjobs (suspend): $SUSP"

echo "-- eso"
kubectl get deploy external-secrets -n external-secrets -o jsonpath='{.status.readyReplicas}' 2>/dev/null | grep -q '^1$' && ok "external-secrets operator running" || fail "external-secrets operator not running (run eso-up.sh)"
kubectl get pod openbao-0 -n nam-secrets -o jsonpath='{.status.phase}' 2>/dev/null | grep -q Running && ok "openbao running" || fail "openbao not running (run eso-up.sh)"
kubectl get secretstore nam-openbao -n "$NS" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}' 2>/dev/null | grep -q True && ok "secretstore nam-openbao ready" || fail "secretstore nam-openbao not ready (run eso-seed.sh)"
NES=$(kubectl get externalsecret -n "$NS" -o jsonpath='{range .items[*]}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}' 2>/dev/null | grep -c True)
[ "$NES" = 7 ] && ok "externalsecrets synced: 7/7" || fail "externalsecrets synced: $NES/7 (run eso-seed.sh)"
BT=$(kubectl get secret openbao-root-token -n nam-secrets -o jsonpath='{.data.token}' 2>/dev/null | base64 -d); NB=$(printf '%s\n' "$BT" | kubectl exec -i -n nam-secrets openbao-0 -- sh -c 'IFS= read -r BAO_TOKEN; export BAO_TOKEN BAO_ADDR=http://127.0.0.1:8200; bao kv list -format=json -mount=secret nam' 2>/dev/null | python3 -c 'import sys,json;print(len(json.load(sys.stdin)))' 2>/dev/null || echo 0); unset BT
[ "$NB" -ge 7 ] 2>/dev/null && ok "openbao holds $NB nam secrets" || fail "openbao holds ${NB:-0}/7 nam secrets (restarted empty? run eso-seed.sh)"
echo "-- secrets"
for s in dev-tls-secret ghcr-secret gardeners-secrets grove-secrets marketplace-secrets tending-secrets visitor-services-secrets; do
  kubectl get secret "$s" -n "$NS" >/dev/null 2>&1 && ok "secret $s" || fail "secret $s missing (run up.sh)"
done

echo "-- edge"
kubectl get pods -n ingress-nginx --field-selector=status.phase=Running --no-headers 2>/dev/null | grep -q . && ok "ingress-nginx controller running" || fail "ingress-nginx controller not running"
if kubectl get ingress bonsai-ingress -n "$NS" >/dev/null 2>&1; then
  ok "ingress bonsai-ingress present"
  kubectl get secret bonsai-tls-secret -n "$NS" >/dev/null 2>&1 && ok "tls secret bonsai-tls-secret issued" || info "bonsai-tls-secret not issued (cert-manager missing or not ready); ingress-nginx serves its default certificate"
else fail "ingress bonsai-ingress missing"; fi

echo "-- wiring"
NE=$(kubectl get endpoints -n "$NS" -o json 2>/dev/null | python3 -c '
import sys,json
try: d=json.load(sys.stdin)["items"]
except Exception: d=[]
print(" ".join(e["metadata"]["name"] for e in d if not any(s.get("addresses") for s in (e.get("subsets") or []))))')
[ -z "$NE" ] && ok "every service has ready endpoints" || fail "services with no endpoints: $NE"
fin
