#!/usr/bin/env bash
set -u

LANES="nam-bonsai kam-bonsai jam-bonsai"
KINDS="statefulset deployment rollout.argoproj.io cloneset.apps.kruise.io"
STATE_DIR="$HOME/lane-state"
MAX_LOAD=8
PAUSE=20
mkdir -p "$STATE_DIR"

# tool namespaces owned by each lane (edit here to add more)
# external-secrets and nam-secrets (ESO + OpenBao) are shared infrastructure for nam-bonsai: no lane scales them
tools_of() {
  case "$1" in
    jam-bonsai) echo "traefik" ;;
    nam-bonsai) echo "nam-observability" ;;
    *)          echo "" ;;
  esac
}

usage() {
  echo "usage: bash ~/lane.sh <nam-bonsai|kam-bonsai|jam-bonsai> <status|off|on>"
  exit 1
}

[ $# -eq 2 ] || usage
NS="$1"
ACTION="$2"
case "$NS" in
  nam-bonsai|kam-bonsai|jam-bonsai) ;;
  *) usage ;;
esac

# $1 = namespace. Prints: kind name replicas
list_workloads() {
  for kind in $KINDS; do
    kubectl get "$kind" -n "$1" --no-headers \
      -o custom-columns='NAME:.metadata.name,REPLICAS:.spec.replicas' 2>/dev/null \
      | awk -v k="$kind" '{r=$2; if (r !~ /^[0-9]+$/) r=0; print k, $1, r}'
  done
}

wait_calm() {
  for i in $(seq 1 60); do
    load=$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)
    if [ "$load" -lt "$MAX_LOAD" ]; then return 0; fi
    echo "load is $load, waiting..."
    sleep 10
  done
  echo "node never calmed down, stopping"
  exit 1
}

engine_pause() {
  case "$NS" in
    nam-bonsai)
      kubectl scale statefulset argocd-application-controller -n argocd --replicas=0 ;;
    jam-bonsai)
      flux suspend kustomization jam-bonsai -n flux-system ;;
    kam-bonsai)
      if pgrep -f "tilt up" > /dev/null; then
        echo "Tilt is running. Press Ctrl+C in its own terminal (never tilt down), then run this again."
        exit 1
      fi ;;
  esac
}

engine_resume() {
  case "$NS" in
    nam-bonsai)
      kubectl scale statefulset argocd-application-controller -n argocd --replicas=1 ;;
    jam-bonsai)
      flux resume kustomization jam-bonsai -n flux-system ;;
    kam-bonsai)
      echo "Tilt owns this lane. Start it yourself in WSL with SOPS_AGE_KEY_FILE set: tilt up" ;;
  esac
}

set_cronjobs() {
  for cj in $(kubectl get cronjob -n "$NS" -o name); do
    kubectl patch "$cj" -n "$NS" -p "{\"spec\":{\"suspend\":$1}}"
  done
}

check_others_off() {
  for other in $LANES; do
    if [ "$other" = "$NS" ]; then continue; fi
    n=$(kubectl get pods -n "$other" --field-selector=status.phase=Running --no-headers 2>/dev/null | grep -v care-reminder | wc -l)
    if [ "$n" -gt 0 ]; then
      echo "$other still has $n running pods. Turn it off first."
      exit 1
    fi
  done
}

# $1 = namespace. Saves replica counts, then scales everything to 0.
scale_ns_off() {
  local ns="$1"
  local snap="$STATE_DIR/$ns.tsv"
  list_workloads "$ns" > "$snap.tmp"
  local total
  total=$(awk '{s+=$3} END {print s+0}' "$snap.tmp")
  if [ "$total" -gt 0 ]; then
    mv "$snap.tmp" "$snap"
    echo "saved replica counts for $ns"
  else
    rm "$snap.tmp"
    echo "$ns already at 0, keeping the old snapshot"
  fi
  list_workloads "$ns" | while read -r kind name replicas; do
    kubectl scale "$kind/$name" -n "$ns" --replicas=0
  done
}

# $1 = namespace, $2 = db or app. Restores saved counts one at a time.
scale_ns_from_snapshot() {
  local ns="$1"
  local snap="$STATE_DIR/$ns.tsv"
  while read -r kind name replicas; do
    case "$name" in
      *db*) group=db ;;
      *)    group=app ;;
    esac
    if [ "$group" != "$2" ]; then continue; fi
    if [ "$replicas" -le 0 ]; then continue; fi
    wait_calm
    echo "scaling $ns: $kind/$name to $replicas"
    kubectl scale "$kind/$name" -n "$ns" --replicas="$replicas"
    sleep "$PAUSE"
  done < "$snap"
}

do_status() {
  echo "--- $NS workloads (kind name replicas)"
  list_workloads "$NS"
  for t in $(tools_of "$NS"); do
    echo "--- tool $t (kind name replicas)"
    list_workloads "$t"
  done
  n=$(kubectl get pods -n "$NS" --field-selector=status.phase=Running --no-headers 2>/dev/null | grep -v care-reminder | wc -l)
  echo "--- running pods: $n"
}

do_off() {
  engine_pause
  set_cronjobs true
  scale_ns_off "$NS"
  for t in $(tools_of "$NS"); do
    scale_ns_off "$t"
  done
  echo "$NS is off"
}

do_on() {
  check_others_off
  wait_calm
  if [ "$NS" = "kam-bonsai" ]; then
    engine_resume
    exit 0
  fi
  if [ ! -f "$STATE_DIR/$NS.tsv" ]; then
    echo "no snapshot for $NS. It was never turned off with this script."
    exit 1
  fi
  for t in $(tools_of "$NS"); do
    if [ -f "$STATE_DIR/$t.tsv" ]; then
      scale_ns_from_snapshot "$t" db
      scale_ns_from_snapshot "$t" app
    else
      echo "no snapshot for tool $t, skipping"
    fi
  done
  scale_ns_from_snapshot "$NS" db
  scale_ns_from_snapshot "$NS" app
  set_cronjobs false
  engine_resume
  echo "$NS is on"
}

case "$ACTION" in
  status) do_status ;;
  off)    do_off ;;
  on)     do_on ;;
  *)      usage ;;
esac
