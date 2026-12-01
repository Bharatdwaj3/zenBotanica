cd "${REDASH_DIR:-/mnt/c/Users/Jay/redash}" || exit 1
D="$HOME/.cache/botany-tilt"; O=k8s/kam-bomsai/observability; . "$D/obs.env"
r=$(kubectl kustomize "$O" 2>&1); rc=$?
sealed=$(echo "$r" | grep -c '^kind: SealedSecret$'); oldns=$(echo "$r" | grep -c 'namespace: nam-bonsai')
mem=$(echo "$r" | grep -c 'memory:'); dep=$(echo "$r" | grep -c '^kind: Deployment$'); ing=$(echo "$r" | grep -c '^kind: Ingress$')
echo "render exit=$rc SealedSecret=$sealed (want 0) nam-bonsai refs=$oldns (want 0) memory=$mem (want $((BM+12))) Deployments=$dep (want $BD) Ingress=$ing (want 1)"
ok=1; derr=""
[ "$rc" = "0" ] && [ "$sealed" = "0" ] && [ "$oldns" = "0" ] && [ "$mem" = "$((BM+12))" ] && [ "$dep" = "$BD" ] && [ "$ing" = "1" ] || ok=0
if [ "$ok" = "1" ]; then derr=$(echo "$r" | kubectl apply --dry-run=server -f - 2>&1 | grep -viE ' (configured|unchanged|created)( \(server dry run\))?$' | head -5); [ -z "$derr" ] || ok=0; fi
if [ "$ok" != "1" ]; then
  echo "render check failed"; echo "$r" | head -3 | cut -c1-160; [ -n "$derr" ] && echo "dry run: $derr"
  mv "$O" "$D/obs-failed-$(date +%s)"; echo "new folder moved to $D (nothing deleted)"; git status --short; exit 1
fi
echo "render and server dry run OK (nothing applied). Part 4 OK"
