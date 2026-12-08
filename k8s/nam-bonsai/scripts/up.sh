#!/usr/bin/env bash
# nam-bonsai bring-up: Argo CD (GitOps) + cert-manager + secrets + the nam-bonsai Application.
# Idempotent: each step is skipped when already done.  usage: up.sh [--check]
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
ARGOCD_VERSION=v3.5.2
CERT_MANAGER_VERSION=v1.21.3   # latest 1.21 patch; tested to Kubernetes 1.36 upstream, cluster is newer
MIN_MB="${NAM_MIN_MB:-3500}"
HERE=k8s/nam-bonsai/scripts
ARGOCD_URL="https://raw.githubusercontent.com/argoproj/argo-cd/$ARGOCD_VERSION/manifests/install.yaml"
CM_URL="https://github.com/cert-manager/cert-manager/releases/download/$CERT_MANAGER_VERSION/cert-manager.yaml"
say(){ echo "[nam-up $(date +%H:%M:%S)] $*"; }
die(){ say "STOP: $*"; exit 1; }
AV=$(free -m | awk '/Mem:/{print $7}')
have_argocd(){ kubectl get deploy argocd-server -n argocd >/dev/null 2>&1; }
have_cm(){ kubectl get deploy cert-manager -n cert-manager >/dev/null 2>&1; }

if [ "${1:-}" = "--check" ]; then
  RC=0
  kubectl get nodes --request-timeout=10s >/dev/null 2>&1 && say "cluster reachable" || { say "cluster UNREACHABLE"; RC=1; }
  say "memory available: ${AV} MB (bring-up wants >= ${MIN_MB}; switch the other lane off first if lower)"
  have_argocd && say "argo cd: installed" || say "argo cd: not installed (will install $ARGOCD_VERSION)"
  have_cm && say "cert-manager: installed" || say "cert-manager: not installed (will install $CERT_MANAGER_VERSION)"
  for u in "$ARGOCD_URL" "$CM_URL"; do
    C=$(curl -sL -m 30 -r 0-0 -o /dev/null -w %{http_code} "$u")
    case "$C" in 200|206) say "reachable $C ${u##*/}";; *) say "UNREACHABLE $C $u"; RC=1;; esac
  done
  bash $HERE/nam-secrets.sh --check >/dev/null 2>&1 && say "secrets: 7 decrypt ok" || { say "secrets: check FAILED"; RC=1; }
  bash $HERE/eso-up.sh --check >/dev/null 2>&1 && say "eso+openbao: chart values ok" || { say "eso+openbao: check FAILED"; RC=1; }
  [ -f k8s/nam-bonsai/argo/application.yaml ] && say "application manifest present" || { say "application manifest MISSING"; RC=1; }
  exit $RC
fi

kubectl get nodes --request-timeout=10s >/dev/null 2>&1 || die "cluster unreachable (Docker Desktop up?)"
[ "${AV:-0}" -ge "$MIN_MB" ] || die "only ${AV} MB available (< ${MIN_MB}); switch the other lane off first (lane-switch.sh), or set NAM_MIN_MB to override"

if have_argocd; then say "argo cd already installed"; else
  say "installing Argo CD $ARGOCD_VERSION"
  kubectl create namespace argocd --dry-run=client -o yaml | kubectl apply -f - >/dev/null || die "cannot create argocd namespace"
  kubectl apply --server-side --force-conflicts -n argocd -f "$ARGOCD_URL" >/dev/null || die "argo cd install failed"
fi
say "waiting for Argo CD (up to 10 min)"
kubectl rollout status statefulset/argocd-application-controller -n argocd --timeout=600s >/dev/null 2>&1 || die "argocd-application-controller not ready"
for d in argocd-redis argocd-repo-server argocd-server; do
  kubectl rollout status deploy/$d -n argocd --timeout=300s >/dev/null 2>&1 || die "$d not ready"
done
# no SSO or notifications in this lab: save memory
kubectl scale deploy argocd-dex-server argocd-notifications-controller -n argocd --replicas=0 >/dev/null 2>&1 || true

if have_cm; then say "cert-manager already installed"; else
  say "installing cert-manager $CERT_MANAGER_VERSION"
  kubectl apply --server-side -f "$CM_URL" >/dev/null || say "WARN: cert-manager install failed; continuing without TLS issuance"
fi
for d in cert-manager cert-manager-webhook cert-manager-cainjector; do
  kubectl rollout status deploy/$d -n cert-manager --timeout=300s >/dev/null 2>&1 || say "WARN: $d not ready (soft step; ingress-nginx will serve its default certificate)"
done

say "creating namespace nam-bonsai"
kubectl apply -f "$HERE/../namespace.yaml" >/dev/null || die "namespace step failed"
say "installing external-secrets + nam-only openbao"
bash $HERE/eso-up.sh || die "eso-up failed"
say "seeding openbao from the SOPS files (values not printed)"
bash $HERE/eso-seed.sh || die "eso-seed failed"
say "applying the nam-bonsai Application"
kubectl apply -f k8s/nam-bonsai/argo/application.yaml >/dev/null || die "cannot apply the Application"

say "waiting for the Application to sync and become healthy (up to 15 min)"
S=""
for i in $(seq 1 90); do
  S=$(kubectl get application nam-bonsai -n argocd -o jsonpath='{.status.sync.status}/{.status.health.status}' 2>/dev/null)
  [ "$S" = "Synced/Healthy" ] && break
  [ $((i % 6)) -eq 0 ] && say "  still ${S:-pending}"
  sleep 10
done
bash $HERE/health-check.sh; HC=$?
say "reach it:  kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 28443:443   then   https://bonsai.127.0.0.1.nip.io:28443"
say "argo cd ui: kubectl port-forward -n argocd svc/argocd-server 8080:443  (initial admin password is in secret argocd-initial-admin-secret; not printed)"
[ "$S" = "Synced/Healthy" ] || say "WARN: Application is ${S:-unknown} after 15 min"
exit $HC
