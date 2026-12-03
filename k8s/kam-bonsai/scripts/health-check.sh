#!/usr/bin/env bash
# Read-only end-to-end health check for the kam-bonsai lane. Run in WSL. Prints no secret values.
W=/mnt/c/Users/Jay/redash; NS=kam-bonsai; P=0; F=0
[ -d "$W" ] && command -v pgrep >/dev/null || { echo "Run this in the WSL terminal, not Git Bash or PowerShell."; exit 1; }
ok(){ echo "PASS  $*"; P=$((P+1)); }; bad(){ echo "FAIL  $*"; F=$((F+1)); }; info(){ echo "INFO  $*"; }
code(){ curl -s -m 6 -o /dev/null -w '%{http_code}' "$@"; }
echo "== platform"
timeout 40 docker info >/dev/null 2>&1 && ok "docker answers" || bad "docker does not answer within 40s"
kubectl get nodes --no-headers 2>/dev/null | grep -q ' Ready' && ok "node Ready" || bad "node not Ready"
TP=$(pgrep -f '^tilt up' | head -1)
[ -n "$TP" ] && ok "tilt running" || bad "tilt not running"
[ -n "$TP" ] && { [ "$(readlink /proc/$TP/cwd)" = "$W" ] && ok "tilt runs from the Windows folder" || bad "tilt cwd is $(readlink /proc/$TP/cwd)"; }
[ "$(pgrep -fc 'kubectl port-forward.*18080')" -ge 1 ] && ok "18080 ingress forward up" || bad "18080 forward missing (run: bash ~/zb-up.sh)"
echo "== tilt resources"
tilt get uiresource -o json 2>/dev/null | SUSP="$(kubectl get cronjob -n $NS -o jsonpath='{range .items[?(@.spec.suspend==true)]}{.metadata.name} {end}' 2>/dev/null)" python3 -c '
import sys,json
bad=[]
for i in json.load(sys.stdin)["items"]:
    s=i.get("status",{}); r=s.get("runtimeStatus"); u=s.get("updateStatus"); n=i["metadata"]["name"]
    if n=="caddy" or n in __import__("os").environ.get("SUSP","").split() or n.startswith(("cadvisor","grafana","loki","prometheus","promtail")): continue
    if r not in ("ok","not_applicable","none") or u not in ("ok","none","not_applicable"): bad.append(n+" runtime="+str(r)+" update="+str(u))
print("tilt resources not ok:", bad if bad else "none"); sys.exit(1 if bad else 0)' && ok "tilt resources ok" || bad "tilt resource problem (above)"
echo "== workloads"
kubectl get pods -n $NS -o json | python3 -c '
import sys,json
bad=[];n=0
for p in json.load(sys.stdin)["items"]:
    n+=1; ph=p["status"]["phase"]; cs=p["status"].get("containerStatuses",[])
    if ph=="Succeeded": continue
    if ph!="Running" or not all(c.get("ready") for c in cs): bad.append(p["metadata"]["name"]+" "+ph)
print(n, "pods; problems:", bad if bad else "none")
sys.exit(1 if bad else 0)' && ok "all pods Running and ready" || bad "pod problems (above)"
kubectl get rollout -n $NS -o json | python3 -c '
import sys,json
bad=[]; items=json.load(sys.stdin)["items"]
for r in items:
    if r["status"].get("availableReplicas",0)!=r["spec"].get("replicas",1): bad.append(r["metadata"]["name"])
print(len(items),"rollouts; not fully available:",bad if bad else "none"); sys.exit(1 if bad else 0)' && ok "all Rollouts available" || bad "Rollouts not available"
kubectl get statefulset -n $NS -o json | python3 -c '
import sys,json
bad=[]; items=json.load(sys.stdin)["items"]
for s in items:
    if s["status"].get("readyReplicas",0)!=s["spec"].get("replicas",1): bad.append(s["metadata"]["name"])
print(len(items),"statefulsets; not ready:",bad if bad else "none"); sys.exit(1 if bad else 0)' && ok "all databases ready" || bad "database not ready"
R=$(kubectl get pods -n $NS --no-headers | awk '$4>5{printf "%s(%s) ",$1,$4}'); [ -z "$R" ] && info "no pod with more than 5 restarts" || info "pods with more than 5 restarts: $R"
echo "== app endpoints (tilt forwards)"
for pr in 9001 9002 9003 9004 9005 9010; do c=$(code http://127.0.0.1:$pr/); [ "$c" != 000 ] && ok "localhost:$pr -> $c" || bad "localhost:$pr unreachable"; done
echo "== ingress on 18080"
for h in frontend grove gardeners marketplace tending visitor-services mailhog; do
  c=$(code -H "Host: $h.127.0.0.1.sslip.io" http://127.0.0.1:18080/)
  case "$c" in 000|502|503|504) bad "$h ingress -> $c";; *) ok "$h ingress -> $c";; esac
done
for h in grafana prometheus; do c=$(code -H "Host: $h.127.0.0.1.sslip.io" http://127.0.0.1:18080/); info "$h ingress -> $c (observability may be off)"; done
echo "== caddy gateway"
kubectl get deploy caddy -n $NS -o jsonpath='{.status.readyReplicas}' 2>/dev/null | grep -q 1 && ok "caddy deployment ready" || info "caddy not running (start: tilt trigger caddy)"
echo "== secrets decrypt (no values printed)"
n=0; badn=0
for f in $W/infra/dev/secrets/*.sops.yaml $W/k8s/kam-bonsai/observability/secrets/*.sops.yaml; do n=$((n+1)); /usr/local/bin/sops -d "$f" >/dev/null 2>&1 || { badn=$((badn+1)); echo "   cannot decrypt: ${f#$W/}"; }; done
[ $badn -eq 0 ] && ok "$n SOPS files decrypt" || bad "$badn of $n SOPS files fail to decrypt"
echo "== helm chart"
H=$(helm template kam-bonsai $W/k8s/kam-bonsai/helm -n $NS 2>&1); K=$(printf '%s\n' "$H" | grep -c '^kind:')
[ "$K" -ge 1 ] && info "chart renders $K objects" || bad "chart does not render"
E=$(printf '%s\n' "$H" | kubectl apply --dry-run=server -n $NS -f - 2>&1 | grep -i -E 'error|invalid' | head -3)
[ -z "$E" ] && ok "server dry-run of the chart is clean" || { bad "dry-run errors:"; echo "$E"; }
echo "== wiring audit"
bash $W/k8s/kam-bonsai/scripts/wiring-check.sh 2>&1 | grep -E 'wiring problems|MISSING|NO ENDPOINTS|DANGLING' | sed 's/^/   /'
echo "== host + repo"
info "$(free -m | awk 'NR==2{print "memory available: "$7" MB"}')"
W2=$(kubectl get events -n $NS --field-selector type=Warning --sort-by=.lastTimestamp 2>/dev/null | tail -4); [ -n "$W2" ] && { info "recent warning events:"; echo "$W2" | sed 's/^/   /'; }
info "git: $(git -C $W status -sb | head -1)"
echo; echo "RESULT: $P passed, $F failed"
