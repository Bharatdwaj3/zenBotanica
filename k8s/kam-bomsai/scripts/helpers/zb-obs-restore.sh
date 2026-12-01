D="$HOME/.cache/botany-tilt"; O="${REDASH_DIR:-/mnt/c/Users/Jay/redash}/k8s/kam-bomsai/observability"
[ -f "$D/obs.env" ] || { echo "STOP: run the fixed part 1 first"; exit 1; }
[ ! -e "$O" ] || { echo "STOP: $O already exists"; exit 1; }
n=$(find "$D" -maxdepth 1 -type d -name 'obs-failed-*' | wc -l)
[ "$n" = "1" ] || { echo "STOP: expected 1 obs-failed folder, found $n"; exit 1; }
f=$(find "$D" -maxdepth 1 -type d -name 'obs-failed-*')
[ -f "$f/kustomization.yaml" ] && [ -f "$f/ingress.yaml" ] || { echo "STOP: files missing in $f"; exit 1; }
mv "$f" "$O" && echo "restored: $(find "$O" -type f | wc -l) files (want 2)"
