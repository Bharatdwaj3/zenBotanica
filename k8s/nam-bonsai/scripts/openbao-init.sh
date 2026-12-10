#!/usr/bin/env bash
# k8s/nam-bonsai/scripts/openbao-init.sh
# Initialises the persistent nam OpenBao once, unseals it and enables KV v2 at secret/. Safe to re-run.
# Keeps the unseal key (openbao-unseal-key) and the root token (openbao-root-token) in nam-secrets. Values are never printed.
set -euo pipefail
NS=nam-secrets; POD=openbao-0
die() { echo "STOP: $*" >&2; exit 1; }
bx() { kubectl exec -n "$NS" "$POD" -- env BAO_ADDR=http://127.0.0.1:8200 bao "$@" </dev/null; }
put() { kubectl create secret generic "$1" -n "$NS" --from-file="$2"="$3" --dry-run=client -o yaml | kubectl apply -f - >/dev/null; }
S=""
for _ in $(seq 1 60); do S=$(bx status -format=json 2>/dev/null || true); [ -n "$S" ] && break; sleep 2; done
[ -n "$S" ] || die "$POD does not answer"
if ! echo "$S" | grep -Eq '"initialized": *true'; then
  INIT=$(bx operator init -key-shares=1 -key-threshold=1 -format=json) || die "init failed"
  KEY=$(printf '%s' "$INIT" | python3 -c 'import sys,json;print(json.load(sys.stdin)["unseal_keys_b64"][0])')
  TOK=$(printf '%s' "$INIT" | python3 -c 'import sys,json;print(json.load(sys.stdin)["root_token"])')
  INIT=""
  put openbao-unseal-key key <(printf '%s' "$KEY") || die "could not store the unseal key"
  put openbao-root-token token <(printf '%s' "$TOK") || die "could not store the root token"
  KEY=""; TOK=""
  echo "ok  initialised; unseal key and root token stored in $NS"
fi
S=$(bx status -format=json 2>/dev/null || true)
if echo "$S" | grep -Eq '"sealed": *true'; then
  KEY=$(kubectl get secret openbao-unseal-key -n "$NS" -o jsonpath='{.data.key}' | base64 -d) || die "no openbao-unseal-key secret"
  printf '%s\n' "$KEY" | kubectl exec -i -n "$NS" "$POD" -- sh -c 'IFS= read -r K; BAO_ADDR=http://127.0.0.1:8200 exec bao operator unseal "$K"' >/dev/null || die "unseal failed"
  KEY=""; echo "ok  unsealed"
fi
TOK=$(kubectl get secret openbao-root-token -n "$NS" -o jsonpath='{.data.token}' | base64 -d)
ENABLE='IFS= read -r BAO_TOKEN; export BAO_TOKEN; export BAO_ADDR=http://127.0.0.1:8200; bao secrets list | grep -q "^secret/" || bao secrets enable -path=secret kv-v2 >/dev/null'
ok=0
for _ in $(seq 1 10); do
  if printf '%s\n' "$TOK" | kubectl exec -i -n "$NS" "$POD" -- sh -c "$ENABLE" 2>/dev/null; then ok=1; break; fi
  sleep 2
done
TOK=""
[ "$ok" = 1 ] || die "could not enable the secret/ store"
echo "ok  secret/ (KV v2) ready"
