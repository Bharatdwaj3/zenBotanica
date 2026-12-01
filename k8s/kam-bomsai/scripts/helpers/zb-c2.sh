#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; D="$HOME/.cache/botany-tilt"; cd "$N" || exit 1
F=k8s/kam-bomsai/observability; B=k8s/observability
stop() { echo "STOP: $1"; exit 1; }
for f in promtail-config.yml env-patch-grafana.yaml env-patch-promtail.yaml; do [ ! -e $F/$f ] || stop "$F/$f already exists"; done
grep -q configMapGenerator $F/kustomization.yaml && stop "kustomization already edited"
git show HEAD:$B/promtail-config.yml > "$D/promtail-orig.yml" || stop "cannot read committed promtail config"
echo "== 1. promtail config copy with path fix (from the committed base) =="
python3 -I - <<'PY'
import os
s=open(os.path.expanduser('~/.cache/botany-tilt/promtail-orig.yml'),newline='').read()
assert '\r\n' not in s
old="""      - source_labels: [__meta_kubernetes_namespace, __meta_kubernetes_pod_name, __meta_kubernetes_pod_uid, __meta_kubernetes_pod_container_name]
        separator: /
        target_label: __path__
        replacement: /var/log/pods/$1_$2_$3/$4/*.log
"""
new="""      - source_labels: [__meta_kubernetes_pod_uid]
        target_label: __path__
        regex: (.*)
        replacement: /var/log/pods/*$1/*/*.log
"""
assert s.count(old)==1, 'path block not found exactly once'
open('k8s/kam-bomsai/observability/promtail-config.yml','w',newline='').write(s.replace(old,new,1)); print('promtail-config.yml written')
PY
[ $? = 0 ] || stop "promtail copy failed, nothing changed"
echo "== 2. env patches =="
cat > $F/env-patch-grafana.yaml <<'YAML1'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: grafana
spec:
  template:
    spec:
      containers:
        - name: bonsai-grafana
          env:
            - name: LOKI_USER
              valueFrom:
                secretKeyRef:
                  name: loki-push-creds
                  key: LOKI_USER
            - name: LOKI_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: loki-push-creds
                  key: LOKI_PASSWORD
            - name: PROM_USER
              valueFrom:
                secretKeyRef:
                  name: prometheus-web-creds
                  key: PROM_USER
            - name: PROM_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: prometheus-web-creds
                  key: PROM_PASSWORD
YAML1
cat > $F/env-patch-promtail.yaml <<'YAML2'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: promtail
spec:
  template:
    spec:
      containers:
        - name: bonsai-promtail
          env:
            - name: LOKI_USER
              valueFrom:
                secretKeyRef:
                  name: loki-push-creds
                  key: LOKI_USER
            - name: LOKI_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: loki-push-creds
                  key: LOKI_PASSWORD
YAML2
echo "env patches written"
echo "== 3. kustomization: add the two patches and the config replace =="
python3 -I - <<'PY'
p='k8s/kam-bomsai/observability/kustomization.yaml'; s=open(p,newline='').read()
assert '\r\n' not in s
a="\npatches:\n"
assert s.count(a)==1, 'patches anchor not found exactly once'
assert 'configMapGenerator' not in s
s=s.replace(a,a+"  - path: env-patch-grafana.yaml\n  - path: env-patch-promtail.yaml\n",1)
if not s.endswith('\n'): s+='\n'
s+="\nconfigMapGenerator:\n  - name: promtail-config\n    behavior: replace\n    files:\n      - promtail-config.yml\n"
open(p,'w',newline='').write(s); print('kustomization edited')
PY
[ $? = 0 ] || stop "kustomization edit failed, the 3 new files are unreferenced"
git status --short
echo "RESULT: files written, run script 3"
