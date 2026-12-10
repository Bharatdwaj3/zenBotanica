# nam-bonsai runbook

The Argo CD GitOps lane. Namespace `nam-bonsai`. Source of truth is GitHub `main`, path `k8s/nam-bonsai`.
Stack: Argo CD v3.5.2 (namespace `argocd`), cert-manager v1.21.3, Argo Rollouts and ingress-nginx (already in the cluster).
The Application `nam-bonsai` (`argo/application.yaml`) syncs automatically with selfHeal on, prune off and no cascade finalizer,
so deleting the Application never deletes PVCs or data.

## Layout

- `kustomization.yaml` sets the namespace, patches replicas to 1, and includes `namespace.yaml`, `workloads/`, `ingress/` and `secrets/`
- `workloads/` holds the 36 manifests; its kustomization carries the `images:` mapping to `ghcr.io/bharatdwaj3/botany-*:7416c9e`
- `ingress/` holds `ingress.yaml` (the `/` route and TLS), `issuer.yaml` (cert-manager self-signed) and `api.yaml` (the `/api/v1` routes)
- `secrets/` holds the SecretStore `nam-openbao` and 7 ExternalSecrets (External Secrets Operator reading OpenBao `secret/nam/*`)
- `observability/` is its own Argo CD Application in namespace `nam-observability`, replicas 0 until started with `observability/obs.sh up` (see its README)
- `argo/application.yaml` is applied by `scripts/up.sh` and is deliberately not part of the kustomization
- `scripts/` holds `up.sh`, `eso-up.sh`, `eso-seed.sh`, `openbao-init.sh`, `health-check.sh`, `wiring-check.sh` (`nam-secrets.sh` is the older direct-apply path, being retired)

## Switching lanes

    bash ~/lane-switch.sh status
    bash ~/lane-switch.sh switch nam-bonsai [--dry]
    bash ~/lane-switch.sh switch kam-bonsai [--dry]

Off takes verified `pg_dumpall` dumps (`~/lane-state/dumps/<lane>-<time>`, copied to `E:\Imp\zb-db-dumps`), scales everything to zero,
pauses the Argo CD application controller (otherwise selfHeal scales it back) and suspends the CronJob. PVCs are kept.
On restores the replica counts from the snapshot and resumes the controller.
A lane that is absent is created by `lanes.d/nam-bonsai.up.sh`, which runs `scripts/up.sh` (idempotent; `--check` only reports).
Only one lane should be on at a time: with kam on, about 3 GB of the 6 GB WSL limit is free; `up.sh` refuses to run below 3500 MB.

## Reaching it

    kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 28443:443

then `https://bonsai.127.0.0.1.nip.io:28443`. The certificate is self-signed (cert-manager), so the browser warns.
Kind publishes no host ports 80/443, hence the port-forward. nam uses 28443 (HTTPS) and 28080 (HTTP), so it never collides with kam's 8443, 18080 and 9001-9010.
Argo CD UI: `kubectl port-forward -n argocd svc/argocd-server 8080:443`; the initial admin password is in the secret `argocd-initial-admin-secret`.

## Routing

The Ingress sends `/` to `frontend:5114` and `/api/v1/<area>` to the backends (`ingress/api.yaml`, copied from the kam chart):

- auth, botanist, apprentice, caretaker, and the masters aliases go to gardeners:4003
- specimen, storage, cart, wishlist go to grove:4001
- session, penalty, care, and the tending alias go to tending:4002
- product, listing go to marketplace:4005
- ticket, violation, help-request go to visitor-services:4004

The frontend's own nginx (`frontend-nginx-config`, mounted over `/etc/nginx/conf.d`) has no proxy rules.
The repo's `frontend/nginx.conf` has them but is shadowed by that ConfigMap, so the edge does the routing.

## Checks

    bash k8s/nam-bonsai/scripts/health-check.sh      # Application, Rollouts, StatefulSets, PVCs, pods, secrets, ingress, endpoints
    bash k8s/nam-bonsai/scripts/wiring-check.sh      # services to workloads to ports, probes, ingress backends, secret hosts; no values printed
    bash k8s/nam-bonsai/scripts/eso-seed.sh --check      # decrypts the 7 SOPS files, writes nothing

## Changing things

Edit, commit and push to `main`. Argo CD pulls from GitHub, so unpushed changes are not deployed.
It polls about every 3 minutes; to force it:

    kubectl annotate application nam-bonsai -n argocd argocd.argoproj.io/refresh=hard --overwrite

Secrets come from OpenBao through External Secrets (ExternalSecrets are in Git, values are not). The source stays the SOPS files in `infra/dev/secrets`; after changing one, run `scripts/eso-seed.sh`, which reloads OpenBao, and ESO updates the Secrets within the hour (or force a sync by annotating the ExternalSecret).
Image tags: bump the `images:` block in `workloads/kustomization.yaml`. The care-reminder CronJob pins `botany-tending:d32fb84` separately.

## Known gotchas

- Caddy was removed from nam; the edge is ingress-nginx alone.
- Observability is off by default: `bash k8s/nam-bonsai/observability/obs.sh up` starts it. Grafana: `kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 28080:80`, then http://grafana.127.0.0.1.nip.io:28080.
- `FRONTEND_ORIGIN=http://localhost:5173` in the secrets is the backends' CORS origin; it is not used with same-origin `/api` routing.
- The `tending-care-reminder` CronJob runs every 5 minutes (not suspended in nam). PodSecurity `restricted` warns about its template; enforcement is `baseline`.
- Obsolete, kept for reference: `k8s/bonsai/*`, `bonsai-app.yaml`, `botany-services-app.yaml`.
- The nam databases are separate from kam's and started empty.
- OpenBao is persistent: file storage on a 1Gi volume in `nam-secrets`, installed by `eso-up.sh`. It always starts sealed after a restart; the `openbao-unsealer` Deployment (`k8s/nam-secrets/unsealer.yaml`, applied by `eso-up.sh`, not by Argo CD) opens it within about 15 seconds, so after a WSL restart just wait a minute. The unseal key and root token live in the secrets `openbao-unseal-key` and `openbao-root-token` in `nam-secrets`. If the Kind cluster itself is rebuilt the volume is gone: run `eso-up.sh` (it runs `openbao-init.sh`), then `eso-seed.sh` and `obs.sh seed`, then annotate the SecretStores in `nam-bonsai` and `nam-observability` with `force-sync=$(date +%s)` so ESO re-checks them.

## Recovery

- Lane switched off by mistake: `bash ~/lane-switch.sh switch nam-bonsai`.
- Application not Synced/Healthy: `kubectl get application nam-bonsai -n argocd` and `kubectl describe application nam-bonsai -n argocd`, then `health-check.sh`.
- Data: the dumps are `pg_dumpall` output per database pod; restore by feeding the dump to `psql` in the matching DB pod.
