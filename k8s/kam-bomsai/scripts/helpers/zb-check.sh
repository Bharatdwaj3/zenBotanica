#!/usr/bin/env bash
cd /mnt/c/Users/Jay/redash || exit 1
ns=kam-bomsai
PSQL='psql -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-${POSTGRES_USER:-postgres}}" -At'
zb_q() { kubectl exec -i -n $ns "$1" -- sh -c "$PSQL"; }
echo "== 1. .sops.yaml rules (recipients masked) =="
sed -E 's/age1[a-z0-9]+/<age-recipient>/g' .sops.yaml 2>&1 | head -20
echo "== 2. files in infra/dev/secrets =="
ls infra/dev/secrets
echo "== 3. windows listeners on 80 and 443 =="
powershell.exe -NoProfile -Command "Get-NetTCPConnection -LocalPort 80,443 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalPort,OwningProcess | Format-Table -HideTableHeaders" 2>&1 | tr -d '\r' | head -6
echo "(empty above = nothing listening)"
echo "== 4. rows a wipe would lose (estimates) =="
for db in gardeners grove marketplace tending visitor-services; do
  echo "-- $db"
  zb_q $db-db-0 <<'SQL' 2>&1 | head -8
SELECT relname || '=' || n_live_tup FROM pg_stat_user_tables WHERE n_live_tup > 0 AND relname NOT LIKE '\_prisma%';
SQL
done
echo "== 5. Tiltfile absolute paths =="
grep -nE '/mnt/c|/home/|/Users/' Tiltfile | cut -c1-140
echo "(end)"
echo "== 6. Tiltfile build and sync lines =="
grep -nE 'docker_build|sync\(|watch_file|k8s_yaml\(' Tiltfile | grep -v 'sops -d' | cut -c1-140 | head -20
