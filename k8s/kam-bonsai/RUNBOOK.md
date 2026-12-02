# kam-bonsai lane: how it works and how to rebuild it

Namespace and folder spelling is `kam-bonsai` everywhere in the repo. Lines marked VERIFY were not re-checked while writing this. Run the check before trusting them.

## 1. What this is

The local-development lane of zenBotanica: one Kind cluster on Docker Desktop (WSL2 Ubuntu-22.04) runs the five backends, the frontend, five Postgres databases, MailHog and the Firebase emulator, plus a Caddy gateway. Tilt builds and deploys them. Helm renders the manifests. SOPS (age) encrypts every secret in git. Observability (Prometheus, Grafana, Loki, Promtail, cAdvisor) starts on demand and is delivered with Kustomize, not Helm.

The other two lanes (jam-bonsai with Flux, nam-bonsai with Argo CD) are switched off to save memory. `scripts/lane.sh` switches lanes: `bash ~/lane.sh <nam-bonsai|kam-bonsai|jam-bonsai> <status|off|on>`.

## 2. The one working clone

The only clone is the Windows folder `C:\Users\Jay\redash`, reached from WSL as `/mnt/c/Users/Jay/redash`. All scripts run from there. Scripts read `REDASH_DIR` and default to that path. There is no second clone.

## 3. How it fits together

    Windows 11 -> WSL2 (6 GB cap, systemd on) -> Docker Desktop -> Kind node
      namespace kam-bonsai  : apps (Argo Rollouts), databases, MailHog, Firebase, Caddy, observability
      namespace argo-rollouts: Rollouts controller
      namespace ingress-nginx: reached through a port-forward on 18080
    Tilt (run from the repo folder): builds images, renders the Helm chart, applies secrets

What Tilt does (see `Tiltfile`):
- Builds the five backend images and the frontend. Backends use `Dockerfile.dev` (Chainguard base images).
- `helm template` renders `k8s/kam-bonsai/helm` and Tilt applies it. No Helm release object exists in the cluster, so `helm list` shows nothing. That is expected.
- Applies observability from `k8s/kam-bonsai/observability` through Kustomize.
- Decrypts 13 SOPS secrets with `/usr/local/bin/sops -d` and applies them.
- Caddy is not started automatically. Start it with `tilt trigger caddy`.

Ports on your machine: apps 9001-9005, frontend 9010, ingress 18080, Caddy 8443.
Ingress hosts follow `<name>.127.0.0.1.sslip.io:18080`.

## 4. Where things live

| Path | Job |
|---|---|
| `Tiltfile` | builds, Helm render, secrets, on-demand resources |
| `k8s/kam-bonsai/helm/` | the Helm chart (32 templates, 43 objects). Source of truth for what is deployed |
| `k8s/kam-bonsai/observability/` | observability overlay and `obs.sh` (`up`, `status`, `down`) |
| `k8s/kam-bonsai/scripts/` | `zb-up.sh`, `lane.sh`, and one-off helpers in `helpers/` |
| `infra/dev/secrets/` | SOPS-encrypted app secrets (8 files) |
| `kind-config.yaml` | Kind cluster config (repo root) |

Not used by the lane: `k8s/kam-bonsai/chart/` (an old empty stub), `infra/helm/*`, `k8s/helm/bonsai`, and the Kustomize base and overlay files that the chart was generated from.

## 5. Rules of the lane

1. Changes reach the cluster through Tilt. Never run `kubectl apply -k` or `helm install` on the lane. It overwrites what Tilt built.
2. Never run `tilt down`. It deletes the workloads. To stop Tilt, kill only the `tilt up` process.
3. Secrets are SOPS files only. No secret values in git, chat or logs.
4. Lane commits use `[skip ci]` (the CI manifest-update job points at a removed path).
5. Edit the chart in `k8s/kam-bonsai/helm/templates` and `values.yaml` directly. The one-time helmify conversion is not repeated.

## 6. Daily use

| Task | Command (WSL) |
|---|---|
| Restore the lane after a host restart | `bash ~/zb-up.sh` |
| Check pods | `kubectl get pods -n kam-bonsai` |
| Apply a code change | save the file, then `tilt trigger <service>` (see section 7) |
| Observability on / status / off | `bash /mnt/c/Users/Jay/redash/k8s/kam-bonsai/observability/obs.sh up` (or `status`, `down`) |
| Start Caddy | `tilt trigger caddy`, then use `https://localhost:8443` |
| Free memory | `kubectl scale deploy/caddy -n kam-bonsai --replicas=0` |

`~/zb-up.sh` and `~/lane.sh` are two-line wrappers that call the copies in the repo. `.zshrc` starts `zb-up.sh` once per shell if Tilt is not running and Docker answers. Log: `~/.cache/botany-tilt/autostart.log`.

## 7. Live update does not work from the Windows folder

Tilt's file watcher gets no events from `/mnt/c`. It records zero file events, even for files written from WSL. So saving a file does not update the pod automatically.

Workaround: after saving, run `tilt trigger <service>`. This does a full image rebuild, not a quick sync, and recreates that service's Rollout, so expect a short gap for that service. No polling mode is documented for this Tilt version.

## 8. Rebuild from nothing

Each step ends with a check. Do not continue until it passes.

1. **Windows and WSL.** Install WSL2 with Ubuntu-22.04 and Docker Desktop (WSL integration on). `C:\Users\<you>\.wslconfig` needs `memory=6GB` and `swap=8GB` under `[wsl2]`. `/etc/wsl.conf` needs `systemd=true` under `[boot]`. Then `wsl --shutdown` and reopen. Check: `docker info >/dev/null && echo ok; free -m`.
2. **Tools** (versions in use: kind 0.33.0, kubectl 1.34.1, Tilt 0.33.10, Helm 3.21.4, sops 3.9.1, age 1.0.0, helmify). Check: `for t in kind kubectl tilt helm sops age; do command -v $t >/dev/null && echo "ok $t" || echo "MISSING $t"; done`. Note: `sops` has no `version` subcommand. Use `sops --version`.
3. **Clone** into the Windows folder with line endings untouched: `git clone -c core.autocrlf=false https://github.com/Bharatdwaj3/zenBotanica.git /mnt/c/Users/Jay/redash`. Add it as a safe directory: `git config --global --add safe.directory /mnt/c/Users/Jay/redash`.
4. **Age key.** Restore the private key to `~/.config/sops/age/keys.txt` (mode 600). It is not in git. Without it no secret can be read. Check without printing anything: `sops -d /mnt/c/Users/Jay/redash/infra/dev/secrets/grove-secrets.sops.yaml >/dev/null && echo decrypt-ok`.
5. **`.env` files.** Six git-ignored files are needed: repo root, `gardeners`, `grove`, `marketplace`, `tending`, `visitor-services`. They are not in git. Restore them from your own backup.
6. **Cluster.** `kind create cluster --config kind-config.yaml`. Check: `kubectl get nodes` shows Ready. VERIFY: the running cluster was created without these port mappings and works through the 18080 and 8443 port-forwards, so the mappings are not required.
7. **Add-ons.** ingress-nginx v1.15.1 and the Argo Rollouts controller in namespace `argo-rollouts`. VERIFY the exact install manifests you used before. Check: `kubectl get pods -n ingress-nginx` and `kubectl get pods -n argo-rollouts`.
8. **Start.** `bash ~/zb-up.sh` (create the two wrappers first, or run `bash k8s/kam-bonsai/scripts/zb-up.sh` directly). Tilt builds can fail on the Docker credential helper. `zb-up.sh` already works around it with an empty `DOCKER_CONFIG`. Wait for all pods: `kubectl get pods -n kam-bonsai` (14 Running plus one Completed job pod at last count).
9. **Smoke test.** `curl -s -o /dev/null -w "%{http_code}\n" -H 'Host: frontend.127.0.0.1.sslip.io' http://127.0.0.1:18080/` returns 200. Also `http://localhost:9001/` (grove) and `http://localhost:9010/` (frontend).
10. **Observability (optional).** `obs.sh up`, wait 60 seconds, `obs.sh status`. Open `http://grafana.127.0.0.1.sslip.io:18080`, Dashboards, kam-bonsai overview. `obs.sh down` returns about 0.6 GB.

## 9. Observability, in short

Prometheus 512Mi, Grafana 512Mi, Loki 384Mi plus an nginx sidecar 64Mi, Promtail 128Mi, cAdvisor 256Mi. Worst-case total about 1.9 GiB. Stop adding components if free memory drops under about 1 GB. Loki stores to `/tmp/loki`, so its logs vanish when the pod stops. In Promtail's config a literal `$` is written `$$`. Grafana at 256Mi was OOM-killed; keep 512Mi. Never edit the shared `k8s/observability/` folder. Lane-specific changes go under `k8s/kam-bonsai/observability/`.

## 10. Known limits and traps

- Tilt and the 18080 forward die on every WSL or Docker restart. `bash ~/zb-up.sh` restores both.
- The cluster publishes only `127.0.0.1:<port>->6443`, so NodePort 30443 is unreachable from the host. Caddy is reached through a port-forward on 8443. Recreating the cluster would wipe all data.
- Pod restarts around host restarts are common. A restart count in the high teens on databases, Firebase and MailHog is not by itself a fault.
- Tilt v0.33.10 (December 2023) is old. It works here.
- CI and the plain `Dockerfile`s are intentionally unchanged. Chainguard base images are in the five backend `Dockerfile.dev` files only.
- There is no metrics-server, so `kubectl top` does not work. Use Prometheus.
- In zsh, an unquoted variable is not word-split. Use explicit arguments.
- HTTPS is prepared (self-signed secrets) but inactive on the ingress.

## 11. If something breaks

| Symptom | First check |
|---|---|
| Ingress unreachable | the 18080 forward is gone; run `bash ~/zb-up.sh` |
| `tilt` commands fail | Tilt is not running; run `bash ~/zb-up.sh` |
| Pods Pending after a restart | node NotReady or memory; `free -m`, then `kubectl get nodes` |
| Build fails on credentials | `DOCKER_CONFIG` must point at the empty config (`zb-up.sh` sets it) |
| Grafana restarting | `kubectl describe pod` for OOMKilled; limit must be 512Mi |
| Loki or Promtail 401 | username and password must match across `loki-push-creds` and `loki-htpasswd` |
| Promtail sends nothing | relabel `__path__` must use `$$1`; check the pod log |
| A secret will not decrypt | the age key is missing or wrong; see step 4 |

## 12. Open items

- Age key: a copy exists at `C:\Users\Jay\age-key-backup` (same disk). One off-machine copy is still needed.
- The six `.env` files have no backup outside the working folder.
- Cluster leftovers to clean on request: the `promtail-config-gc5hfh8628` ConfigMap, the Loki-API and Loki-Fresh Grafana datasources, and the Completed `care-reminder-smoke` pod.
- Decide whether to remove the unused `k8s/kam-bonsai/chart/` stub.
- Auto-start after a real WSL restart is not confirmed.
