#!/usr/bin/env bash
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"; cd "$N" || exit 1
F=k8s/kam-bomsai/observability/kustomization.yaml
stop() { echo "STOP: $1"; exit 1; }
echo "== state =="; echo "wsl: $(uptime -p) node: $(kubectl get nodes --no-headers 2>&1 | awk '{print $2}' | head -1) tilt: $(pgrep -fc '^tilt up')"
echo "dirty files: $(git status --short | wc -l)"; [ "$(git status --short | wc -l)" = "0" ] || stop "clone not clean"
git fetch -q origin; echo "behind: $(git rev-list --count HEAD..origin/main)"; [ "$(git rev-list --count HEAD..origin/main)" = "0" ] || stop "behind origin, pull --ff-only first"
R0=$(kubectl kustomize k8s/kam-bomsai 2>&1) || stop "overlay does not render now"
bm=$(echo "$R0" | grep -c 'memory:'); b512=$(echo "$R0" | grep -c 'memory: 512Mi')
echo "before: memory lines=$bm, 512Mi lines=$b512"
python3 -I - <<'PY'
p='k8s/kam-bomsai/observability/kustomization.yaml'; s=open(p,newline='').read()
assert '\r\n' not in s, 'CRLF file'
g=s.index('- name: bonsai-grafana'); pr=s.index('name: prometheus', g)
i=s.index('memory: 256Mi', g)
assert i < pr, 'grafana 256Mi not found inside the grafana block'
open(p,'w',newline='').write(s[:i]+'memory: 512Mi'+s[i+len('memory: 256Mi'):]); print('grafana limit edited')
PY
[ $? = 0 ] || stop "edit failed, nothing changed"
r=$(kubectl kustomize k8s/kam-bomsai 2>&1); rc=$?
am=$(echo "$r" | grep -c 'memory:'); a512=$(echo "$r" | grep -c 'memory: 512Mi')
echo "after: exit=$rc memory lines=$am (want $bm) 512Mi lines=$a512 (want $((b512+1)))"
ok=1; [ "$rc" = "0" ] && [ "$am" = "$bm" ] && [ "$a512" = "$((b512+1))" ] || ok=0
derr=""; if [ "$ok" = "1" ]; then derr=$(echo "$r" | kubectl apply --dry-run=server -f - 2>&1 | grep -viE ' (configured|unchanged|created)( \(server dry run\))?$' | head -5); [ -z "$derr" ] || ok=0; fi
if [ "$ok" != "1" ]; then echo "check failed"; [ -n "$derr" ] && echo "$derr"; git checkout -- $F; echo "restored"; git status --short; exit 1; fi
echo "render and server dry run OK (nothing applied)"
git diff --stat; git diff -U0 -- $F | grep '^[-+] ' | cut -c1-120
