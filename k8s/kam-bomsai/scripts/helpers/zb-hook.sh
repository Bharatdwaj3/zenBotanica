#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"; cd "$N" || exit 1
K=k8s/kam-bomsai/kustomization.yaml; T=Tiltfile
stop() { echo "STOP: $1"; exit 1; }
echo "== preconditions =="
echo "dirty files: $(git status --short | wc -l)"; [ "$(git status --short | wc -l)" = "0" ] || stop "clone not clean"
grep -q observability $K && stop "kustomization already mentions observability"
grep -q observability $T && stop "Tiltfile already mentions observability"
echo "tracked observability files: $(git ls-files k8s/kam-bomsai/observability | wc -l)"; [ "$(git ls-files k8s/kam-bomsai/observability | wc -l)" = "7" ] || stop "expected 7 tracked files"
[ "$(pgrep -fc '^tilt up')" = "1" ] || stop "tilt not running"
R0=$(kubectl kustomize k8s/kam-bomsai 2>&1) || stop "current overlay does not render"
bi=$(echo "$R0" | grep -c '^kind: Ingress$'); bd=$(echo "$R0" | grep -c '^kind: Deployment$'); bm=$(echo "$R0" | grep -c 'memory:'); bt=$(echo "$R0" | grep -c 'secretName: kam-tls'); br=$(echo "$R0" | grep -c 'ssl-redirect: "false"')
echo "before: Ingress=$bi Deployments=$bd memory=$bm tls=$bt ssl-redirect=$br"
echo "== 1. kustomization: add the folder =="
python3 -I - <<'PY'
p='k8s/kam-bomsai/kustomization.yaml'; s=open(p,newline='').read()
assert '\r\n' not in s, 'CRLF file'
a="  - ingress-tools.yaml\n"
assert s.count(a)==1, 'anchor not found exactly once'
open(p,'w',newline='').write(s.replace(a,a+"  - observability\n",1)); print('kustomization edited')
PY
[ $? = 0 ] || stop "kustomization edit failed, nothing changed"
r=$(kubectl kustomize k8s/kam-bomsai 2>&1); rc=$?
ai=$(echo "$r" | grep -c '^kind: Ingress$'); ad=$(echo "$r" | grep -c '^kind: Deployment$'); am=$(echo "$r" | grep -c 'memory:'); at=$(echo "$r" | grep -c 'secretName: kam-tls'); ar=$(echo "$r" | grep -c 'ssl-redirect: "false"')
sealed=$(echo "$r" | grep -c '^kind: SealedSecret$'); old=$(echo "$r" | grep -c 'namespace: nam-bonsai')
echo "after: exit=$rc Ingress=$ai (want $((bi+1))) Deployments=$ad (want $((bd+5))) memory=$am (want $((bm+12))) tls=$at (want $((bt+1))) ssl-redirect=$ar (want $((br+1))) SealedSecret=$sealed (want 0) nam-bonsai=$old (want 0)"
ok=1; [ "$rc" = "0" ] && [ "$ai" = "$((bi+1))" ] && [ "$ad" = "$((bd+5))" ] && [ "$am" = "$((bm+12))" ] && [ "$at" = "$((bt+1))" ] && [ "$ar" = "$((br+1))" ] && [ "$sealed" = "0" ] && [ "$old" = "0" ] || ok=0
derr=""; if [ "$ok" = "1" ]; then derr=$(echo "$r" | kubectl apply --dry-run=server -f - 2>&1 | grep -viE ' (configured|unchanged|created)( \(server dry run\))?$' | head -5); [ -z "$derr" ] || ok=0; fi
if [ "$ok" != "1" ]; then echo "render check failed"; echo "$r" | head -3 | cut -c1-160; [ -n "$derr" ] && echo "dry run: $derr"; git checkout -- $K; echo "kustomization restored"; git status --short; exit 1; fi
echo "render and server dry run OK (nothing applied)"
echo "== 2. Tiltfile: load the 5 secrets, define the 5 workloads as on-demand =="
python3 -I - <<'PY'
p='Tiltfile'; s=open(p,newline='').read()
a="k8s_yaml(local('/usr/local/bin/sops -d infra/dev/secrets/kam-tls-secret.sops.yaml', quiet=True))"
assert s.count(a)==1, 'anchor not found exactly once'
assert 'observability' not in s, 'already wired'
e='\r\n' if '\r\n' in s else '\n'
add=''
for n in ['grafana-secrets','loki-htpasswd','loki-push-creds','prometheus-web-config','prometheus-web-creds']:
    add+=e+"k8s_yaml(local('/usr/local/bin/sops -d k8s/kam-bomsai/observability/secrets/%s.sops.yaml', quiet=True))"%n
add+=e+e+"# observability: defined, started on demand with: tilt trigger <name>"
for n in ['prometheus','grafana','loki','promtail','cadvisor']:
    add+=e+"k8s_resource('%s', auto_init=False, labels=['observability'])"%n
open(p,'w',newline='').write(s.replace(a,a+add,1)); print('Tiltfile edited')
PY
git status --short
echo "== 3. live check (tilt reloads) =="
for i in $(seq 1 18); do c=$(kubectl get secret -n kam-bomsai --no-headers 2>/dev/null | awk '$1 ~ /^(grafana-secrets|loki-htpasswd|loki-push-creds|prometheus-web-config|prometheus-web-creds)$/' | wc -l); [ "$c" = "5" ] && break; sleep 5; done
echo "observability secrets in cluster: $c (want 5)"
echo "tilt resources: $(tilt get uiresource 2>/dev/null | awk '{print $1}' | grep -E '^(grafana|prometheus|loki|promtail|cadvisor)$' | paste -sd' ')"
echo "observability pods running: $(kubectl get pods -n kam-bomsai --no-headers | grep -cE '^(grafana|prometheus|loki|promtail|cadvisor)-') (want 0, on demand)"
echo "lane pods ready: $(kubectl get pods -n kam-bomsai --no-headers | grep -vE 'care-reminder|^(grafana|prometheus|loki|promtail|cadvisor)-' | awk '{split($2,a,"/")} $3=="Running" && a[1]==a[2] && a[1]>0' | wc -l) (want 13)"
echo "tilt errors (last 3):"; tail -n 300 "$D/tilt.log" | grep -E 'ERROR|Error ' | tail -3 | cut -c1-170
echo "(end)"
