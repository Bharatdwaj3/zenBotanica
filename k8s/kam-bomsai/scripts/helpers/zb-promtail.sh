#!/usr/bin/env bash
ns=kam-bomsai; N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"
mask() { sed -E 's#(://[^:/ ]+:)[^@ ]*@#\1<pw>@#g; s/(pass(word)?|token|secret)(["= :]+)[^ ,}"]+/\1\3<hidden>/Ig'; }
pp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^promtail-/ {print $1; exit}')
echo "== 1. why the pod is failing =="
kubectl get pod $pp -n $ns -o jsonpath='phase={.status.phase} last={.status.containerStatuses[0].lastState.terminated.reason} exit={.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
kubectl logs -n $ns $pp --previous --tail=12 2>&1 | mask | cut -c1-200
echo "== 2. promtail ConfigMap in the cluster (relabel and client lines, masked) =="
cm=$(kubectl get deploy promtail -n $ns -o jsonpath='{.spec.template.spec.volumes[?(@.name=="promtail-claim0")].configMap.name}')
echo "configmap: $cm"
kubectl get cm $cm -n $ns -o jsonpath='{.data.promtail-config\.yml}' | grep -nE 'url:|source_labels|separator|target_label|regex|replacement|__path__|job_name' | mask | cut -c1-190
echo "literal password in the ConfigMap URL (count): $(kubectl get cm $cm -n $ns -o jsonpath='{.data.promtail-config\.yml}' | grep -cE '://[^:$]+:[^$@]+@')"
echo "== 3. the committed source config (repo) =="
grep -nE 'url:|source_labels|separator|target_label|regex|replacement|__path__' "$N/k8s/observability/promtail-config.yml" | mask | cut -c1-190
echo "== 4. cluster secrets vs git (equality only, no values) =="
for s in loki-push-creds loki-htpasswd; do
  cu=$(kubectl get secret $s -n $ns -o jsonpath='{.data.LOKI_USER}' 2>/dev/null | base64 -d 2>/dev/null)
  gu=$(sops -d --extract '["stringData"]["LOKI_USER"]' "$N/k8s/kam-bomsai/observability/secrets/$s.sops.yaml" 2>/dev/null)
  [ "$s" = "loki-push-creds" ] && echo " $s LOKI_USER cluster==git: $([ -n "$cu" ] && [ "$cu" = "$gu" ] && echo yes || echo NO)"
done
cuh=$(kubectl get secret loki-htpasswd -n $ns -o jsonpath='{.data.loki-htpasswd}' | base64 -d | cut -d: -f1)
guh=$(sops -d --extract '["stringData"]["loki-htpasswd"]' "$N/k8s/kam-bomsai/observability/secrets/loki-htpasswd.sops.yaml" 2>/dev/null | cut -d: -f1)
echo " loki-htpasswd user cluster==git: $([ -n "$cuh" ] && [ "$cuh" = "$guh" ] && echo yes || echo NO)  push-creds user equals htpasswd user: $([ "$cu" = "$cuh" ] && echo yes || echo NO)"
echo "== 5. old repo (the /mnt/c checkout): any modified secret files? =="
git -C /mnt/c/Users/Jay/redash status --short 2>&1 | grep -E 'observability|secrets' | head -6; echo "(end)"
echo "== 6. loki: label names via port-forward (credentials from the secret, never printed) =="
kubectl port-forward -n $ns svc/loki 17010:7010 >/dev/null 2>&1 & pf=$!; sleep 3
u=$(kubectl get secret loki-push-creds -n $ns -o jsonpath='{.data.LOKI_USER}' | base64 -d); p=$(kubectl get secret loki-push-creds -n $ns -o jsonpath='{.data.LOKI_PASSWORD}' | base64 -d)
printf 'user = "%s:%s"\n' "$u" "$p" | curl -s -m 8 -K - -o /tmp/zb-labels.json -w 'labels http=%{http_code}\n' http://127.0.0.1:17010/loki/api/v1/labels
head -c 250 /tmp/zb-labels.json; echo; rm -f /tmp/zb-labels.json; kill $pf 2>/dev/null; unset u p
echo "== 7. node log folders (from the node) =="
echo "folders: $(docker exec kind-control-plane sh -c 'ls /var/log/pods | wc -l')"
docker exec kind-control-plane sh -c 'ls /var/log/pods | grep kam-bomsai | head -3'
echo "== 8. tilt and the lane =="
echo "tilt procs: $(pgrep -fc '^tilt up')  lane pods ready: $(kubectl get pods -n $ns --no-headers | grep -vE 'care-reminder|^(grafana|prometheus|loki|promtail|cadvisor)-' | awk '{split($2,a,"/")} $3=="Running" && a[1]==a[2] && a[1]>0' | wc -l) (want 13)"
