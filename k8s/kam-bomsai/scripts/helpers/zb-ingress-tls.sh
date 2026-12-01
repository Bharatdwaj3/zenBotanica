#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; cd "$N" || exit 1
f=k8s/kam-bomsai/kustomization.yaml
echo "== preconditions =="
echo "dirty files: $(git status --short | wc -l)"; [ "$(git status --short | wc -l)" = "0" ] || { echo "STOP: clone not clean"; exit 1; }
grep -q 'kam-tls' "$f" && { echo "STOP: already patched"; exit 1; }
before=$(kubectl kustomize k8s/kam-bomsai | grep -c 'rewrite-target')
echo "rewrite-target annotations before: $before"
python3 -I - <<'PY'
p='k8s/kam-bomsai/kustomization.yaml'
s=open(p,newline='').read()
assert '\r\n' not in s, 'CRLF file, not patching'
assert s.rstrip('\n').endswith('path: dev-command.yaml'), 'file does not end where expected'
hosts=['gardeners','grove','marketplace','tending','visitor-services','frontend','mailhog']
hl=''.join(' '*14+'- '+h+'.127.0.0.1.sslip.io\n' for h in hosts)
add=("  - target:\n      kind: Ingress\n    patch: |-\n      - op: add\n        path: /spec/tls\n        value:\n          - secretName: kam-tls\n            hosts:\n"+hl+
"  - target:\n      kind: Ingress\n      name: ^kam-bomsai-dev-tools$\n    patch: |-\n      - op: add\n        path: /metadata/annotations\n        value:\n          nginx.ingress.kubernetes.io/ssl-redirect: \"false\"\n"
"  - target:\n      kind: Ingress\n      name: ^(kam-bomsai-alias-masters|kam-bomsai-alias-masters-profile|kam-bomsai-alias-tending|kam-bomsai-dev-frontend-api|kam-bomsai-dev-ingress)$\n    patch: |-\n      - op: add\n        path: /metadata/annotations/nginx.ingress.kubernetes.io~1ssl-redirect\n        value: \"false\"\n")
open(p,'w',newline='').write(s.rstrip('\n')+'\n'+add); print('kustomization patched')
PY
echo "== render checks =="
r=$(kubectl kustomize k8s/kam-bomsai 2>&1); rc=$?
ing=$(echo "$r" | grep -c '^kind: Ingress$'); tls=$(echo "$r" | grep -c 'secretName: kam-tls'); rd=$(echo "$r" | grep -c 'ssl-redirect: "false"'); rw=$(echo "$r" | grep -c 'rewrite-target')
echo "render exit=$rc  Ingress=$ing (want 6)  tls=$tls (want 6)  ssl-redirect=$rd (want 6)  rewrite-target=$rw (want $before)"
ok=1; [ "$rc" = "0" ] && [ "$ing" = "6" ] && [ "$tls" = "6" ] && [ "$rd" = "6" ] && [ "$rw" = "$before" ] || ok=0
if [ "$ok" = "1" ]; then
  echo "server dry run, errors only:"; echo "$r" | kubectl apply --dry-run=server -f - 2>&1 | grep -viE ' (configured|unchanged|created)( \(server dry run\))?$' | head -8; echo "(end)"
  echo "== diff =="; git diff --stat; git diff -U0 -- "$f" | grep '^+' | cut -c1-130
else
  echo "STOP: render check failed, restoring $f"; echo "$r" | head -5 | cut -c1-160; git checkout -- "$f"; git status --short
fi
