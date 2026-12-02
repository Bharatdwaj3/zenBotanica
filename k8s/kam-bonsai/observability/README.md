# kam-bonsai observability

Prometheus (metrics), cAdvisor (container metrics), Loki + Promtail (logs) and Grafana (dashboards).
Everything here is plain files; the lane's Tiltfile loads the secrets and defines the workloads.

## Daily use (run from the repo root, in WSL)
    bash k8s/kam-bonsai/observability/obs.sh status   # what is running, free memory
    bash k8s/kam-bonsai/observability/obs.sh up       # start all five, one at a time, with a memory check
    bash k8s/kam-bonsai/observability/obs.sh down     # stop all five (data and files stay)

Tilt must be running first: `bash ~/zb-up.sh`.
Grafana: http://grafana.127.0.0.1.sslip.io:18080 (user admin; password is in the grafana-secrets secret).
Dashboard: "kam-bonsai overview" in the kam-bonsai folder (memory, CPU, log volume, logs with a search box).

## Where things live
- `kustomization.yaml`        what the lane renders from the shared k8s/observability manifests, plus our patches
- `promtail-config.yml`       which log files Promtail reads (the `$$1` is on purpose: Promtail expands `$` signs)
- `env-patch-*.yaml`          pass the Loki and Prometheus credentials to Promtail and Grafana
- `secrets/*.sops.yaml`       encrypted credentials, applied by Tilt (never edit the cluster copies by hand)
- `dashboards/`               Grafana dashboard JSON and its provider; edit the JSON, commit, then `tilt trigger grafana`

## Good to know
- A fix made only in the cluster is lost at the next Tilt apply. Change the file in git instead.
- Loki keeps logs in /tmp, so logs are lost when the Loki pod restarts. Prometheus and Grafana keep data on 500Mi volumes.
- All five at their limits need about 1.9 GiB; the WSL cap is 6 GB.
