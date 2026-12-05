#!/usr/bin/env bash
# Bring-up hook for lane-switch.sh: creates the nam-bonsai lane (the real logic is in k8s/nam-bonsai/scripts/up.sh).
exec bash "$(cd "$(dirname "$(readlink -f "$0")")/../../../nam-bonsai/scripts" && pwd)/up.sh" "$@"
