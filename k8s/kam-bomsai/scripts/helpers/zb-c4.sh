#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; cd "$N" || exit 1
F=k8s/kam-bomsai/observability; B=k8s/observability
stop() { echo "STOP: $1"; exit 1; }
[ "$(git branch --show-current)" = "main" ] || stop "not on main"
[ "$(git diff --cached --name-only | wc -l)" = "0" ] || stop "something already staged"
kubectl kustomize $F >/dev/null 2>&1 || stop "overlay does not render, run script 3"
extra=$(git status --short | grep -vE "^( M|\?\?) ($F/kustomization.yaml|$F/promtail-config.yml|$F/env-patch-grafana.yaml|$F/env-patch-promtail.yaml|$F/secrets/loki-htpasswd.sops.yaml|$F/secrets/loki-push-creds.sops.yaml|$B/promtail-config.yml)$")
[ -z "$extra" ] || stop "unexpected changes: $extra"
git add $F/promtail-config.yml $F/env-patch-grafana.yaml $F/env-patch-promtail.yaml $F/kustomization.yaml
[ "$(git diff --cached --name-only | wc -l)" = "4" ] || stop "expected exactly 4 staged files"
git commit -q -m "kam-bomsai observability: pass loki and prometheus creds by env, fix promtail log path [skip ci]"
git add $F/secrets/loki-htpasswd.sops.yaml $F/secrets/loki-push-creds.sops.yaml
[ "$(git diff --cached --name-only | wc -l)" = "2" ] || stop "expected exactly 2 staged secrets"
git commit -q -m "kam-bomsai observability: align loki user and password secrets [skip ci]"
git log --oneline -3; git status --short
echo "RESULT: committed locally, not pushed, run script 5"
