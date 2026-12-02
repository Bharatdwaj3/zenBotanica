#!/usr/bin/env bash
# obs: start, stop or check the kam-bonsai observability stack.
# Usage: bash k8s/kam-bonsai/observability/obs.sh status | up | down
ns=kam-bonsai
apps="loki prometheus grafana promtail cadvisor"
mem() { free -m | awk 'NR==2{print $7}'; }
case "${1:-status}" in
  up)
    pgrep -f '^tilt up' >/dev/null || { echo "Tilt is not running. Start it first: bash ~/zb-up.sh"; exit 1; }
    for a in $apps; do
      echo "starting $a"
      kubectl scale deployment/$a -n $ns --replicas=1 >/dev/null
      tilt trigger $a >/dev/null 2>&1
      kubectl rollout status deployment/$a -n $ns --timeout=180s | tail -1
      echo "  available MB: $(mem)"
      [ "$(mem)" -gt 700 ] || { echo "memory is low, stopping here. Run: bash obs.sh down"; exit 1; }
    done
    echo "Grafana: http://grafana.127.0.0.1.sslip.io:18080 (dashboard: kam-bonsai overview)"
    ;;
  down)
    for a in cadvisor promtail grafana prometheus loki; do kubectl scale deployment/$a -n $ns --replicas=0 >/dev/null && echo "stopped $a"; done
    echo "available MB: $(mem)"
    ;;
  status)
    kubectl get pods -n $ns --no-headers | grep -E '^(loki|prometheus|grafana|promtail|cadvisor)-' | awk '{print $1,$2,$3,"restarts="$4}'
    echo "available MB: $(mem)   tilt running: $(pgrep -fc '^tilt up')"
    ;;
  *) echo "usage: bash obs.sh status | up | down"; exit 1;;
esac
