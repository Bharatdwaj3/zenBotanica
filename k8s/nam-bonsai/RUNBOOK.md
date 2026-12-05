# nam-bonsai runbook

The Argo CD GitOps lane. Namespace `nam-bonsai`. Source of truth is GitHub `main`, path `k8s/nam-bonsai`.
Stack: Argo CD v3.5.2 (namespace `argocd`), cert-manager v1.21.3, Argo Rollouts and ingress-nginx (already in the cluster).
The Application `nam-bonsai` (`argo/application.yaml`) syncs automatically with selfHeal on, prune off and no cascade finalizer,
so deleting the Application never deletes PVCs or data.

## Layout

- `kustomization.yaml` sets the namespace, patches replicas to 1, and includes `namespace.yaml`, `workloads/` and `ingress/`
- `workloads/` holds the 36 manifests; its kustomization carries the `images:` mapping to `ghcr.io/bharatdwaj3/botany-*:7416c9e`
- `ingress/` holds `ingress.yaml` (the `/` route and TLS), `issuer.yaml` (cert-manager self-signed) and `api.yaml` (the `/api/v1` routes)
- `argo/application.yaml` is applied by `scripts/up.sh` and is deliberately not part of the kustomization
- `scripts/` holds `up.sh`, `nam-secrets.sh`, `health-check.sh`, `wiring-check.sh`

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

    kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 8443:443

then `https://bonsai.127.0.0.1.nip.io:8443`. The certificate is self-signed (cert-manager), so the browser warns.
Kind publishes no host ports 80/443, hence the port-forward. Port 8443 is also kam's Tilt caddy forward, so use it for one lane at a time.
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
    bash k8s/nam-bonsai/scripts/nam-secrets.sh --check   # decrypts the 7 SOPS files, no cluster writes

## Changing things

Edit, commit and push to `main`. Argo CD pulls from GitHub, so unpushed changes are not deployed.
It polls about every 3 minutes; to force it:

    kubectl annotate application nam-bonsai -n argocd argocd.argoproj.io/refresh=hard --overwrite

Secrets are not synced by Argo CD (they are SOPS); after changing one, run `scripts/nam-secrets.sh`.
Image tags: bump the `images:` block in `workloads/kustomization.yaml`. The care-reminder CronJob pins `botany-tending:d32fb84` separately.

## Known gotchas

- NodePorts are cluster-wide. The nam caddy Service is ClusterIP so it does not hold 30443, which the kam chart pins.
- Observability is not deployed in nam: `infra/helm/bonsai-observability` uses SealedSecrets and the cluster has no sealed-secrets controller.
- `FRONTEND_ORIGIN=http://localhost:5173` in the secrets is the backends' CORS origin; it is not used with same-origin `/api` routing.
- The `tending-care-reminder` CronJob runs every 5 minutes (not suspended in nam). PodSecurity `restricted` warns about its template; enforcement is `baseline`.
- Obsolete, kept for reference: `k8s/bonsai/*`, `bonsai-app.yaml`, `botany-services-app.yaml`.
- The nam databases are separate from kam's and started empty; nothing is shared between lanes.

## Recovery

- Lane switched off by mistake: `bash ~/lane-switch.sh switch nam-bonsai`.
- Application not Synced/Healthy: `kubectl get application nam-bonsai -n argocd` and `kubectl describe application nam-bonsai -n argocd`, then `health-check.sh`.
- Data: the dumps are `pg_dumpall` output per database pod; restore by feeding the dump to `psql` in the matching DB pod.
