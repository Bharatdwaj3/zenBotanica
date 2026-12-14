#!/usr/bin/env bash
# obsolete for nam-bonsai lane: nam secrets now come from ESO + OpenBao; this reads the kam SOPS files
# Apply the nam-bonsai secrets. The SOPS files are stamped kam-bonsai; the namespace is
# rewritten in a pipe, so nothing is written to disk and no value is printed.
# usage: nam-secrets.sh           apply to the cluster (creates the namespace from namespace.yaml)
#        nam-secrets.sh --check   decrypt and validate only, no cluster writes
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
NS=nam-bonsai
MODE=apply; [ "${1:-}" = "--check" ] && MODE=check
SECRETS="dev-tls-secret ghcr-secret gardeners-secrets grove-secrets marketplace-secrets tending-secrets visitor-services-secrets"
[ "$MODE" = apply ] && kubectl apply -f k8s/nam-bonsai/namespace.yaml >/dev/null
for s in $SECRETS; do
  f="infra/dev/secrets/$s.sops.yaml"
  [ -f "$f" ] || { echo "  MISSING $f"; exit 1; }
  J=$(sops -d --output-type json "$f" | python3 -c 'import sys,json;d=json.load(sys.stdin);d["metadata"]["namespace"]="nam-bonsai";json.dump(d,sys.stdout)')
  if [ "$MODE" = check ]; then
    echo "$J" | python3 -c 'import sys,json;d=json.load(sys.stdin);print("  ok  %s/%s %s (%d keys)"%(d["metadata"]["namespace"],d["metadata"]["name"],d.get("type","Opaque"),len(d.get("stringData",d.get("data",{})))))'
  else
    echo "$J" | kubectl apply --server-side -f - -o name | sed 's/^/  applied /'
  fi
done
