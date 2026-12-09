#!/usr/bin/env bash
# k8s/nam-bonsai/scripts/eso-up.sh
# Installs External Secrets Operator and a nam-only OpenBao (persistent, file storage on a volume) for the nam-bonsai lane.
# Usage: eso-up.sh [--check]   (--check validates tools, memory and chart values; changes nothing)
set -euo pipefail
ESO_VERSION="${ESO_VERSION:-2.15.0}"
BAO_VERSION="${BAO_VERSION:-0.30.8}"
MIN_MB="${NAM_MIN_MB:-1000}"
ESO_NS=external-secrets
BAO_NS=nam-secrets
MODE="${1:-run}"
die() { echo "STOP: $*" >&2; exit 1; }
for t in kubectl helm python3 openssl; do command -v "$t" >/dev/null || die "missing tool: $t"; done
AVAIL=$(free -m | awk 'NR==2{print $7}')
[ "$AVAIL" -ge "$MIN_MB" ] || die "only ${AVAIL} MB available (need ${MIN_MB}); free memory or set NAM_MIN_MB"
echo "ok  tools present, ${AVAIL} MB available"
helm repo add external-secrets https://charts.external-secrets.io >/dev/null 2>&1 || true
helm repo add openbao https://openbao.github.io/openbao-helm >/dev/null 2>&1 || true
helm repo update external-secrets openbao >/dev/null 2>&1 || die "helm repo update failed"
helm show values external-secrets/external-secrets --version "$ESO_VERSION" | python3 -c 'import sys,yaml;v=yaml.safe_load(sys.stdin);ok="installCRDs" in v and "resources" in v and "resources" in v.get("webhook",{}) and "resources" in v.get("certController",{});print("ok  ESO chart values" if ok else "MISSING ESO keys; crds="+str(sorted(v.get("crds",{}))));sys.exit(0 if ok else 1)' || die "ESO chart $ESO_VERSION does not have the expected values"
helm show values openbao/openbao --version "$BAO_VERSION" | python3 -c 'import sys,yaml;v=yaml.safe_load(sys.stdin);s=v.get("server",{});ok="enabled" in s.get("dev",{}) and "devRootToken" in s.get("dev",{}) and "resources" in s and "enabled" in v.get("injector",{}) and "enabled" in s.get("authDelegator",{});print("ok  OpenBao chart values" if ok else "MISSING OpenBao keys");sys.exit(0 if ok else 1)' || die "OpenBao chart $BAO_VERSION does not have the expected values"
if [ "$MODE" = "--check" ]; then echo "check only: nothing changed"; exit 0; fi
kubectl cluster-info >/dev/null 2>&1 || die "cluster not reachable"
helm upgrade --install external-secrets external-secrets/external-secrets --version "$ESO_VERSION" -n "$ESO_NS" --create-namespace --set installCRDs=true --set resources.requests.memory=32Mi --set resources.limits.memory=128Mi --set webhook.resources.requests.memory=32Mi --set webhook.resources.limits.memory=64Mi --set certController.resources.requests.memory=32Mi --set certController.resources.limits.memory=96Mi --wait --timeout 4m
kubectl create namespace "$BAO_NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
# persistent OpenBao: file storage on a 1Gi volume. It starts sealed: openbao-init.sh opens it once, the unsealer after every restart.
if kubectl get sts openbao -n "$BAO_NS" >/dev/null 2>&1 && [ -z "$(kubectl get sts openbao -n "$BAO_NS" -o jsonpath='{.spec.volumeClaimTemplates}')" ]; then die "dev-mode OpenBao found in $BAO_NS: delete its StatefulSet once (kubectl delete sts openbao -n $BAO_NS), then run this again"; fi
helm upgrade --install openbao openbao/openbao --version "$BAO_VERSION" -n "$BAO_NS" --set server.dev.enabled=false --set server.dataStorage.size=1Gi --set injector.enabled=false --set server.authDelegator.enabled=false --set server.resources.requests.memory=64Mi --set server.resources.limits.memory=256Mi
bash "$(dirname "$0")/openbao-init.sh"
kubectl apply -f "$(dirname "$0")/../../nam-secrets/unsealer.yaml" >/dev/null
kubectl get crd externalsecrets.external-secrets.io secretstores.external-secrets.io clustersecretstores.external-secrets.io >/dev/null || die "ESO CRDs missing after install"
echo "ESO pods:"; kubectl get pods -n "$ESO_NS" --no-headers
echo "OpenBao pods:"; kubectl get pods -n "$BAO_NS" --no-headers
echo "ok  eso-up complete"
