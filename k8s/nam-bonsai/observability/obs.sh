#!/usr/bin/env bash
# obs: start, stop or check the nam-bonsai observability stack (on demand).
# Namespace nam-observability, delivered by the Argo CD Application nam-observability (../argo/observability-application.yaml).
# Usage: bash k8s/nam-bonsai/observability/obs.sh status | seed | up | down
set -uo pipefail
HERE="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
NS=nam-observability
BAO_NS=nam-secrets
APPS="loki prometheus grafana promtail cadvisor"
NAMES="grafana-secrets loki-htpasswd loki-push-creds prometheus-web-config prometheus-web-creds"
MIN_MB=450
PUT='IFS= read -r BAO_TOKEN; export BAO_TOKEN BAO_ADDR=http://127.0.0.1:8200; exec bao kv put -mount=secret "nam/obs/$1" -'
GET='IFS= read -r BAO_TOKEN; export BAO_TOKEN BAO_ADDR=http://127.0.0.1:8200; exec bao kv get -mount=secret "nam/obs/$1"'

die() {
  echo "STOP: $*" >&2
  exit 1
}

mem() {
  free -m | awk 'NR==2{print $7}'
}

token() {
  kubectl get secret openbao-root-token -n "$BAO_NS" -o jsonpath='{.data.token}' | base64 -d
}

bao_has() {
  printf '%s\n' "$(token)" | kubectl exec -i -n "$BAO_NS" openbao-0 -- sh -c "$GET" sh "$1" >/dev/null 2>&1
}

bao_put() {
  { printf '%s\n' "$(token)"; cat; } | kubectl exec -i -n "$BAO_NS" openbao-0 -- sh -c "$PUT" sh "$1" >/dev/null
}

ENVF="${OBS_ENV_FILE:-$HERE/../../../.env}"

gen() {
  python3 - "$ENVF" <<'PY'
import json,subprocess,sys,bcrypt
def apr1(p):
    return subprocess.run(["openssl","passwd","-apr1","-stdin"],input=p.encode(),capture_output=True,check=True).stdout.decode().strip()
env={}
try:
    lines=open(sys.argv[1],encoding="utf-8").read().splitlines()
except OSError as e:
    sys.exit("cannot read "+sys.argv[1]+": "+str(e))
for line in lines:
    line=line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    if line.startswith("export "):
        line=line[7:]
    k,v=line.split("=",1)
    v=v.strip()
    if len(v)>=2 and v[0]==v[-1] and v[0] in ('"',"'"):
        v=v[1:-1]
    env[k.strip()]=v
need=["GRAFANA_ADMIN_PASSWORD","LOKI_USER","LOKI_PASSWORD","PROM_USER","PROM_PASSWORD"]
bad=[k for k in need if not env.get(k)]
if bad:
    sys.exit("missing or empty in "+sys.argv[1]+": "+", ".join(bad))
for k in ("LOKI_USER","PROM_USER"):
    if ":" in env[k]:
        sys.exit(k+" must not contain a colon")
gp=env["GRAFANA_ADMIN_PASSWORD"]; lu=env["LOKI_USER"]; lp=env["LOKI_PASSWORD"]; pu=env["PROM_USER"]; pp=env["PROM_PASSWORD"]
bc=bcrypt.hashpw(pp.encode(),bcrypt.gensalt(10)).decode()
out={"grafana-secrets":{"GF_SECURITY_ADMIN_PASSWORD":gp},
     "loki-htpasswd":{"loki-htpasswd":"%s:%s\n"%(lu,apr1(lp))},
     "loki-push-creds":{"LOKI_USER":lu,"LOKI_PASSWORD":lp},
     "prometheus-web-config":{"web.yml":"basic_auth_users:\n  %s: %s\n"%(pu,bc)},
     "prometheus-web-creds":{"PROM_USER":pu,"PROM_PASSWORD":pp}}
for k,v in out.items():
    print(k+"\t"+json.dumps(v))
PY
}

cmd_seed() {
  kubectl get pod openbao-0 -n "$BAO_NS" -o jsonpath='{.status.phase}' 2>/dev/null | grep -q Running || die "openbao-0 is not running (run k8s/nam-bonsai/scripts/eso-up.sh)"
  kubectl apply -f "$HERE/namespace.yaml" >/dev/null || die "cannot create namespace $NS"
  kubectl create secret generic openbao-token -n "$NS" --from-file=token=<(token) --dry-run=client -o yaml | kubectl apply -f - >/dev/null || die "cannot copy the OpenBao token into $NS"
  echo "ok  openbao-token present in $NS"
  OUT=$(gen) || die "cannot read the credentials from $ENVF (see the message above)"
  printf '%s\n' "$OUT" | while IFS=$'\t' read -r name json; do
    printf '%s' "$json" | bao_put "$name" || exit 1
    echo "ok  $name (from .env)"
  done || die "writing to OpenBao failed"
  OUT=""
}

cmd_up() {
  [ "$(mem)" -ge "$MIN_MB" ] || die "only $(mem) MB available (need $MIN_MB); free memory first"
  cmd_seed || die "seed failed"
  kubectl apply -f "$HERE/../argo/observability-application.yaml" >/dev/null || die "cannot apply the Argo CD Application"
  kubectl annotate application nam-observability -n argocd argocd.argoproj.io/refresh=hard --overwrite >/dev/null
  echo "waiting for Argo CD to sync nam-observability (it reads GitHub main, so push first)"
  s=""
  for i in $(seq 1 36); do
    s=$(kubectl get application nam-observability -n argocd -o jsonpath='{.status.sync.status}' 2>/dev/null)
    [ "$s" = Synced ] && break
    sleep 5
  done
  [ "$s" = Synced ] || die "Application not Synced after 3 minutes (status: ${s:-unknown}). Is k8s/nam-bonsai/observability pushed to GitHub main?"
  kubectl wait --for=condition=Ready externalsecret --all -n "$NS" --timeout=120s >/dev/null || die "ExternalSecrets not Ready (run: obs.sh seed)"
  for a in $APPS; do
    echo "starting $a"
    kubectl scale deployment/$a -n "$NS" --replicas=1 >/dev/null
    kubectl rollout status deployment/$a -n "$NS" --timeout=180s | tail -n 1
    echo "  available MB: $(mem)"
    if [ "$(mem)" -le 400 ]; then
      echo "memory is low, stopping here. Run: bash k8s/nam-bonsai/observability/obs.sh down"
      exit 1
    fi
  done
  echo "Grafana: kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 28080:80  then  http://grafana.127.0.0.1.nip.io:28080  (dashboard: nam-bonsai overview)"
}

cmd_down() {
  for a in cadvisor promtail grafana prometheus loki; do
    kubectl scale deployment/$a -n "$NS" --replicas=0 >/dev/null 2>&1 && echo "stopped $a"
  done
  echo "available MB: $(mem)"
}

cmd_status() {
  kubectl get application nam-observability -n argocd -o jsonpath='argo cd: sync={.status.sync.status} health={.status.health.status}{"\n"}' 2>/dev/null || echo "argo cd: Application nam-observability not applied yet (run: obs.sh up)"
  kubectl get pods -n "$NS" --no-headers 2>/dev/null | awk '{print $1,$2,$3,"restarts="$4}'
  echo "externalsecrets ready: $(kubectl get externalsecret -n "$NS" -o jsonpath='{range .items[*]}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}' 2>/dev/null | grep -c True)/5"
  echo "available MB: $(mem)"
}

case "${1:-status}" in
  seed) cmd_seed ;;
  up) cmd_up ;;
  down) cmd_down ;;
  status) cmd_status ;;
  *) echo "usage: bash obs.sh status | seed | up | down"; exit 1 ;;
esac
