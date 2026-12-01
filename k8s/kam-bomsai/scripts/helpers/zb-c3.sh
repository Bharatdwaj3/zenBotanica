#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; cd "$N" || exit 1
F=k8s/kam-bomsai/observability
stop() { echo "STOP: $1"; exit 1; }
for f in promtail-config.yml env-patch-grafana.yaml env-patch-promtail.yaml; do [ -e $F/$f ] || stop "$F/$f missing, run script 2"; done
grep -q configMapGenerator $F/kustomization.yaml || stop "kustomization not edited, run script 2"
r=$(kubectl kustomize $F 2>&1); rc=$?
cp=$(echo "$r" | grep -cF '/var/log/pods/*$1/*/*.log'); cl=$(echo "$r" | grep -cF 'http://loki-user:'); co=$(echo "$r" | grep -cF '__meta_kubernetes_pod_name, __meta_kubernetes_pod_uid')
lu=$(echo "$r" | grep -c -- '- name: LOKI_USER$'); pu=$(echo "$r" | grep -c -- '- name: PROM_USER$'); dp=$(echo "$r" | grep -c '^kind: Deployment$')
echo "render: exit=$rc newpath=$cp (want 1) literalcreds=$cl (want 0) oldpath=$co (want 0) LOKI_USER=$lu (want 2) PROM_USER=$pu (want 1) Deployments=$dp (want 5)"
ok=1; [ "$rc" = 0 ] && [ "$cp" = 1 ] && [ "$cl" = 0 ] && [ "$co" = 0 ] && [ "$lu" = 2 ] && [ "$pu" = 1 ] && [ "$dp" = 5 ] || ok=0
derr=""; if [ "$ok" = 1 ]; then derr=$(echo "$r" | kubectl apply --dry-run=server -f - 2>&1 | grep -viE ' (configured|unchanged|created)( \(server dry run\))?$' | head -5); [ -z "$derr" ] || ok=0; fi
if [ "$ok" != 1 ]; then echo "render check failed"; echo "$r" | head -3 | cut -c1-160; [ -n "$derr" ] && echo "dry run: $derr"; git checkout -- $F/kustomization.yaml; echo "kustomization restored; 3 new files left in place, unreferenced"; git status --short; exit 1; fi
echo "RESULT: render and server dry run OK (nothing applied), run script 4"
