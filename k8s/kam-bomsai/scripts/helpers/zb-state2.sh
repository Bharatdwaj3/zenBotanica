#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; ns=kam-bomsai; cd "$N" || exit 1
O=k8s/kam-bomsai/observability/secrets
getv() { local v; v=$(sops -d --extract "[\"stringData\"][\"$2\"]" "$1" 2>/dev/null); [ -n "$v" ] || v=$(sops -d --extract "[\"data\"][\"$2\"]" "$1" 2>/dev/null | base64 -d 2>/dev/null); printf '%s' "$v"; }
echo "== 1. zb-up.sh: directory and Tilt start lines =="
grep -nE 'cd |tilt up|redash' ~/zb-up.sh | cut -c1-140
echo "== 2. the unpushed commits =="
git log --format='%h %ad %s' --date=format:'%b %d %H:%M' origin/main..HEAD | cut -c1-130
git diff --stat origin/main..HEAD | tail -8
echo "== 3. the uncommitted shared promtail config =="
git diff --stat -- k8s/observability/promtail-config.yml | tail -1
echo "literal-password URL lines: working file $(grep -cE '://[^:$]+:[^$@]+@' k8s/observability/promtail-config.yml), HEAD $(git show HEAD:k8s/observability/promtail-config.yml | grep -cE '://[^:$]+:[^$@]+@')"
echo "== 4. working-tree secrets (what Tilt would apply), yes/no only =="
u1=$(getv $O/loki-push-creds.sops.yaml LOKI_USER); p1=$(getv $O/loki-push-creds.sops.yaml LOKI_PASSWORD)
line=$(sops -d $O/loki-htpasswd.sops.yaml 2>/dev/null | python3 -I -c 'import sys,yaml,base64
d=yaml.safe_load(sys.stdin)
s=d.get("stringData") or {k:base64.b64decode(v).decode() for k,v in d.get("data",{}).items()}
print(list(s.values())[0].splitlines()[0])' 2>/dev/null)
u2=${line%%:*}; h=${line#*:}
echo "push user in file: [$u1] (len ${#u1}); htpasswd user in file: [$u2]; password length ${#p1}"
echo "users equal: $([ -n "$u1" ] && [ "$u1" = "$u2" ] && echo yes || echo NO)  hash type: ${h:0:5}"
case "$h" in
  '{SHA}'*) calc="{SHA}$(printf '%s' "$p1" | openssl dgst -sha1 -binary | base64)";;
  '$apr1$'*) calc=$(printf '%s' "$p1" | openssl passwd -apr1 -salt "$(printf '%s' "$h" | cut -d'$' -f3)" -stdin 2>/dev/null);;
  *) calc="";;
esac
echo "hash matches the push password: $([ -n "$calc" ] && [ "$calc" = "$h" ] && echo yes || echo NO)"
echo "== 5. cluster secret vs working tree =="
cu=$(kubectl get secret loki-push-creds -n $ns -o jsonpath='{.data.LOKI_USER}' 2>/dev/null | base64 -d 2>/dev/null)
cp=$(kubectl get secret loki-push-creds -n $ns -o jsonpath='{.data.LOKI_PASSWORD}' 2>/dev/null | base64 -d 2>/dev/null)
echo "cluster push user: [$cu]  equals file: $([ -n "$cu" ] && [ "$cu" = "$u1" ] && echo yes || echo NO)  password equals file: $([ -n "$cp" ] && [ "$cp" = "$p1" ] && echo yes || echo NO)"
echo "== 6. cluster readiness and Loki status code =="
for i in $(seq 1 18); do r=$(kubectl get pods -n $ns --no-headers 2>/dev/null | grep -E '^loki-' | awk '{print $2}'); [ "$r" = "2/2" ] && break; sleep 5; done
echo "loki pod ready: ${r:-none}"
kubectl port-forward -n $ns svc/loki 17010:7010 >/dev/null 2>&1 & pf=$!; sleep 3
printf 'user = "%s:%s"\n' "$cu" "$cp" | curl -s -m 10 -K - -o /dev/null -w 'loki labels with the cluster push creds: http %{http_code}\n' http://127.0.0.1:17010/loki/api/v1/labels
kill $pf 2>/dev/null; unset cp p1
pp=$(kubectl get pods -n $ns --no-headers | awk '$1 ~ /^promtail-/ {print $1; exit}')
echo "promtail: $(kubectl get pod $pp -n $ns --no-headers 2>/dev/null | awk '{print $2,$3,"restarts="$4}')  LOKI_USER seen by the pod: [$(kubectl exec -n $ns $pp -- printenv LOKI_USER 2>/dev/null)]"
echo "tilt procs: $(pgrep -fc '^tilt up')  wsl: $(uptime -p)"
