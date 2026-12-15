#!/usr/bin/env bash
# k8s/nam-bonsai/scripts/eso-seed.sh
# Loads nam-bonsai's 7 secrets from the SOPS files into the nam-only OpenBao (KV v2, mount "secret", path nam/<name>)
# and copies the OpenBao token into nam-bonsai as openbao-token for the SecretStore. Values are never printed.
# Usage: eso-seed.sh [--check]   (--check validates OpenBao and the SOPS sources; writes nothing)
set -euo pipefail
BAO_NS=nam-secrets
NS=nam-bonsai
SRC=k8s/nam-bonsai/secrets-src
NAMES="dev-tls-secret ghcr-secret gardeners-secrets grove-secrets marketplace-secrets tending-secrets visitor-services-secrets"
MODE="${1:-run}"
die() { echo "STOP: $*" >&2; exit 1; }
cd "$(git rev-parse --show-toplevel)"
for t in kubectl sops python3; do command -v "$t" >/dev/null || die "missing tool: $t"; done
kubectl get pod openbao-0 -n "$BAO_NS" -o jsonpath='{.status.phase}' 2>/dev/null | grep -q Running || die "openbao-0 is not running in $BAO_NS (run eso-up.sh first)"
kubectl get secret openbao-root-token -n "$BAO_NS" >/dev/null 2>&1 || die "secret openbao-root-token missing in $BAO_NS"
for n in $NAMES; do [ -f "$SRC/$n.sops.yaml" ] || die "missing $SRC/$n.sops.yaml"; done
dec() { sops -d --output-type json "$SRC/$1.sops.yaml" | python3 -c 'import sys,json,base64;d=json.load(sys.stdin);o={k:base64.b64decode(v).decode() for k,v in (d.get("data") or {}).items()};o.update(d.get("stringData") or {});print(json.dumps(o))'; }
nkeys() { python3 -c 'import sys,json;print(len(json.load(sys.stdin)))'; }
for n in $NAMES; do dec "$n" >/dev/null || die "cannot decrypt $SRC/$n.sops.yaml (check your age key)"; done
echo "ok  OpenBao running, 7 SOPS sources decrypt"
if [ "$MODE" = "--check" ]; then echo "check only: nothing written"; exit 0; fi
TOKEN=$(kubectl get secret openbao-root-token -n "$BAO_NS" -o jsonpath='{.data.token}' | base64 -d)
PUT='IFS= read -r BAO_TOKEN; export BAO_TOKEN; export BAO_ADDR=http://127.0.0.1:8200; exec bao kv put -mount=secret "nam/$1" -'
GET='IFS= read -r BAO_TOKEN; export BAO_TOKEN; export BAO_ADDR=http://127.0.0.1:8200; exec bao kv get -format=json -mount=secret "nam/$1"'
kubectl create secret generic openbao-token -n "$NS" --from-file=token=<(printf '%s' "$TOKEN") --dry-run=client -o yaml | kubectl apply -f - >/dev/null
echo "ok  openbao-token copied into $NS"
for n in $NAMES; do { printf '%s\n' "$TOKEN"; dec "$n"; } | kubectl exec -i -n "$BAO_NS" openbao-0 -- sh -c "$PUT" sh "$n" >/dev/null || die "write failed for $n"; S=$(dec "$n" | nkeys); G=$(printf '%s\n' "$TOKEN" | kubectl exec -i -n "$BAO_NS" openbao-0 -- sh -c "$GET" sh "$n" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["data"]["data"]))'); [ "$S" = "$G" ] || die "key count mismatch for $n (source $S, openbao $G)"; echo "ok  $n  $G keys"; done
unset TOKEN
echo "ok  eso-seed complete"
