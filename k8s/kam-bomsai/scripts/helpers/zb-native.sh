#!/usr/bin/env bash

set -Eeuo pipefail

# ============================================================
# ZenBotanica native WSL + Kubernetes + Tilt setup
# ============================================================

ns="kam-bomsai"
N="${REDASH_DIR:-/mnt/c/Users/Jay/redash}"
D="$HOME/.cache/botany-tilt"

mkdir -p "$D"

trap 'echo "ERROR: Script failed at line $LINENO. Check the output above."' ERR

echo "=========================================="
echo " ZenBotanica native environment"
echo "=========================================="

# 0. Dependencies
for cmd in kubectl git sops tilt psql; do
    if ! command -v "$cmd" >/dev/null 2>&1; then
        echo "STOP: Required command not found: $cmd"
        exit 1
    fi
done

# 1. Kubernetes connectivity
echo
echo "== 1. Kubernetes connectivity =="

if ! kubectl get nodes >/dev/null 2>&1; then
    echo "STOP: Kubernetes cluster unreachable."
    exit 1
fi

kubectl get nodes

# 2. Real PostgreSQL user count
echo
echo "== 2. Real user count =="

user_count="$(
    kubectl exec -n "$ns" gardeners-db-0 -- \
        sh -c 'exec psql \
        -U "${POSTGRES_USER:-postgres}" \
        -d "${POSTGRES_DB:-${POSTGRES_USER:-postgres}}" \
        -Atc "$1"' sh \
        'SELECT count(*) FROM "user";'
)"

if [[ ! "$user_count" =~ ^[0-9]+$ ]]; then
    echo "STOP: Invalid PostgreSQL count: $user_count"
    exit 1
fi

echo "users: $user_count"

# 3. Clone repository
echo
echo "== 3. Clone =="

if [[ -e "$N" ]]; then
    echo "STOP: $N already exists."
    echo "Existing directory will not be modified."
    exit 1
fi

if ! git clone \
    https://github.com/Bharatdwaj3/zenBotanica.git \
    "$N"; then
    echo "STOP: Git clone failed."
    exit 1
fi

cd "$N"

echo "clone head: $(git log -1 --format='%h %s' | cut -c1-80)"

if git show-ref --verify --quiet refs/remotes/origin/main; then
    echo "origin/main: $(git rev-parse --short origin/main)"
else
    echo "STOP: origin/main does not exist."
    exit 1
fi

echo "filesystem: $(stat -f -c %T .)"

# 4. Verify SOPS
echo
echo "== 4. SOPS decryption =="

secret_file="infra/dev/secrets/grove-secrets.sops.yaml"

if [[ ! -f "$secret_file" ]]; then
    echo "STOP: Missing $secret_file"
    exit 1
fi

if sops -d "$secret_file" >/dev/null 2>&1; then
    echo "SOPS decrypt: OK"
else
    echo "STOP: SOPS decryption failed."
    exit 1
fi

# 5. Check existing Tilt
echo
echo "== 5. Tilt process check =="

if pgrep -af '[t]ilt up'; then
    echo "STOP: A Tilt process is already running."
    echo "Stop it manually before running this script again."
    exit 1
fi

echo "No existing Tilt process."

# 6. Prepare isolated Docker configuration
echo
echo "== 6. Docker configuration =="

printf '{"auths":{}}\n' > "$D/config.json"

if [[ -f "$D/tilt.log" ]]; then
    cp "$D/tilt.log" \
       "$D/tilt.$(date +%m%d-%H%M%S).log"
fi

echo "Docker config: $D/config.json"

# 7. Start Tilt
echo
echo "== 7. Starting Tilt =="

cd "$N"

nohup env DOCKER_CONFIG="$D" \
    tilt up --stream=true \
    > "$D/tilt.log" 2>&1 \
    < /dev/null &

tilt_pid=$!

echo "$tilt_pid" > "$D/tilt.pid"

sleep 3

if ! kill -0 "$tilt_pid" 2>/dev/null; then
    echo "STOP: Tilt exited during startup."
    echo "Last 60 log lines:"
    tail -60 "$D/tilt.log"
    exit 1
fi

echo "Tilt PID: $tilt_pid"
echo "Tilt log: $D/tilt.log"

# 8. Final status
echo
echo "=========================================="
echo " Setup launched successfully"
echo "=========================================="

echo "Repository: $N"
echo "Namespace:  $ns"
echo "Users:      $user_count"
echo "Tilt PID:   $tilt_pid"

echo
echo "Monitor Tilt:"
echo "  tail -f \"$D/tilt.log\""

echo
echo "Check Tilt:"
echo "  tilt get uiresources"

echo
echo "Stop Tilt:"
echo "  kill -INT \"\$(cat \"$D/tilt.pid\")\""

echo
echo "Setup complete."
