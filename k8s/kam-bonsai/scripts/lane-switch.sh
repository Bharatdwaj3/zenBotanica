#!/usr/bin/env bash
# lane-switch: find the running lane, turn the other lanes off, turn the target on.
#   bash ~/lane-switch.sh status
#   bash ~/lane-switch.sh switch <nam-bonsai|kam-bonsai|jam-bonsai> [--dry] [--yes]
# off = scale to 0 through lane.sh (replica counts saved in ~/lane-state, volumes and data kept); kam also stops "tilt up"
# on  = restore the saved snapshot through lane.sh (nam/jam), or start tilt through zb-up.sh (kam)
# A lane that is not in the cluster at all is created by an optional hook: lanes.d/<lane>.up.sh next to this script.
set -u
HERE="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
LANE_SH="$HERE/lane.sh"
LANES="nam-bonsai kam-bonsai jam-bonsai"

usage() { echo "usage: bash ~/lane-switch.sh status | switch <${LANES// /|}> [--dry] [--yes]"; exit 1; }
[ $# -ge 1 ] || usage
kubectl get nodes --request-timeout=8s >/dev/null 2>&1 || { echo "cluster unreachable (Docker Desktop up?)"; exit 1; }

tilt_count()   { pgrep -fc '^tilt up'; }
ns_exists()    { kubectl get ns "$1" >/dev/null 2>&1; }
running_pods() { kubectl get pods -n "$1" --field-selector=status.phase=Running --no-headers 2>/dev/null | grep -v care-reminder | wc -l; }
lane_state() {
  ns_exists "$1" || { echo absent; return; }
  if [ "$(running_pods "$1")" -gt 0 ]; then echo on; else echo off; fi
}

do_status() {
  echo "lane          state    detail"
  on_lanes=""
  for l in $LANES; do
    st=$(lane_state "$l"); d=""
    [ "$st" = on ] && { d="running pods: $(running_pods "$l")"; on_lanes="$on_lanes $l"; }
    [ "$st" = absent ] && d="namespace not in the cluster"
    [ "$l" = kam-bonsai ] && d="$d   tilt: $( [ "$(tilt_count)" -gt 0 ] && echo up || echo down )"
    printf '%-13s %-8s %s\n' "$l" "$st" "$d"
  done
  echo "active lane(s):${on_lanes:- none}"
  [ "$(echo $on_lanes | wc -w)" -gt 1 ] && echo "WARNING: more than one lane is running"
  return 0
}

dump_lane() {
  local l="$1" ts out pods p ok=0 bad=0
  pods=$(kubectl get pods -n "$l" --field-selector=status.phase=Running --no-headers -o custom-columns=NAME:.metadata.name 2>/dev/null | grep -E -- '-db-[0-9]+$')
  [ -n "$pods" ] || { echo "no database pods running in $l - nothing to dump"; return 0; }
  ts=$(date +%m%d-%H%M%S); out="$HOME/lane-state/dumps/$l-$ts"; (umask 077; mkdir -p "$out")
  for p in $pods; do
    ( umask 077; kubectl exec -n "$l" "$p" -- sh -c 'pg_dumpall -U "${POSTGRES_USER:-postgres}"' > "$out/$p.sql" 2> "$out/$p.err" )
    if tail -n 5 "$out/$p.sql" | grep -q 'database cluster dump complete' && [ "$(grep -c '^COPY ' "$out/$p.sql")" -eq "$(grep -c '^\\\.$' "$out/$p.sql")" ]; then ok=$((ok+1)); else bad=$((bad+1)); echo "  BAD dump: $p"; fi
  done
  [ "$bad" -eq 0 ] || return 1
  echo "dumped $ok database(s) of $l to $out"
  if [ -d /mnt/e/Imp ]; then mkdir -p /mnt/e/Imp/zb-db-dumps && cp -r "$out" "/mnt/e/Imp/zb-db-dumps/lane-$(basename "$out")" && echo "copy on E:\\Imp\\zb-db-dumps\\lane-$(basename "$out")"; fi
  return 0
}

lane_off() {
  local l="$1"
  dump_lane "$l" || { echo "STOP: pre-switch dump failed for $l - nothing was turned off"; exit 1; }
  if [ "$l" = kam-bonsai ] && [ "$(tilt_count)" -gt 0 ]; then
    echo "stopping tilt up (never tilt down)"
    pkill -f '^tilt up'
    for i in $(seq 1 15); do pgrep -f '^tilt up' >/dev/null || break; sleep 1; done
    pgrep -f '^tilt up' >/dev/null && { echo "STOP: tilt still running"; exit 1; }
  fi
  bash "$LANE_SH" "$l" off
  echo "waiting for pods to drain..."
  for i in $(seq 1 40); do [ "$(running_pods "$l")" -eq 0 ] && break; sleep 3; done
  echo "running pods left in $l: $(running_pods "$l")"
}

lane_on() {
  local l="$1"
  if [ "$l" = kam-bonsai ]; then
    ns_exists kam-bonsai || kubectl create namespace kam-bonsai
    bash "$HERE/zb-up.sh"
  else
    bash "$LANE_SH" "$l" on
  fi
}

do_switch() {
  local T="$1"; shift
  local DRY=0 YES=0
  case " $LANES " in *" $T "*) ;; *) usage ;; esac
  for a in "$@"; do case "$a" in --dry) DRY=1 ;; --yes) YES=1 ;; *) usage ;; esac; done
  local PLAN=()
  for l in $LANES; do
    [ "$l" = "$T" ] && continue
    [ "$(lane_state "$l")" = on ] && PLAN+=("off $l")
  done
  case "$(lane_state "$T")" in
    on)     if [ "$T" = kam-bonsai ] && [ "$(tilt_count)" -eq 0 ]; then PLAN+=("on $T"); else PLAN+=("note $T is already on"); fi ;;
    off)    PLAN+=("on $T") ;;
    absent) if [ "$T" = kam-bonsai ]; then PLAN+=("on $T")
            elif [ -f "$HERE/lanes.d/$T.up.sh" ]; then PLAN+=("create $T")
            else echo "STOP: $T is not in the cluster and has no bring-up hook ($HERE/lanes.d/$T.up.sh)"; exit 1; fi ;;
  esac
  echo "plan to make $T the active lane:"
  for p in "${PLAN[@]}"; do echo "  - $p"; done
  [ "$DRY" -eq 1 ] && { echo "(dry run, nothing changed)"; exit 0; }
  if [ "$YES" -ne 1 ]; then
    printf 'Type yes to run this plan > '; read -r ans < /dev/tty
    [ "$ans" = yes ] || { echo "aborted, nothing changed"; exit 1; }
  fi
  for p in "${PLAN[@]}"; do
    set -- $p
    case "$1" in
      off)    lane_off "$2" ;;
      on)     lane_on "$2" ;;
      create) bash "$HERE/lanes.d/$2.up.sh" ;;
    esac
  done
  do_status
}

do_one() {
  local act="$1"; shift
  [ $# -ge 1 ] || usage
  local T="$1"; shift; local YES=0 DRY=0
  case " $LANES " in *" $T "*) ;; *) usage ;; esac
  for a in "$@"; do case "$a" in --dry) DRY=1 ;; --yes) YES=1 ;; *) usage ;; esac; done
  echo "plan: $act $T   (state now: $(lane_state "$T"))"
  [ "$DRY" -eq 1 ] && { echo "(dry run, nothing changed)"; exit 0; }
  if [ "$YES" -ne 1 ]; then printf 'Type yes to run this plan > '; read -r ans < /dev/tty; [ "$ans" = yes ] || { echo "aborted, nothing changed"; exit 1; }; fi
  if [ "$act" = off ]; then lane_off "$T"; else lane_on "$T"; fi
  do_status
}

case "$1" in
  status) do_status ;;
  off|on) do_one "$@" ;;
  switch) shift; [ $# -ge 1 ] || usage; do_switch "$@" ;;
  *)      usage ;;
esac
