#!/usr/bin/env bash
cd /mnt/c/Users/Jay/redash || exit 1
ns=kam-bomsai; fh='Host: frontend.127.0.0.1.sslip.io'; u=http://127.0.0.1:18080
pf=grove/config/permissions.config.ts
dbq() { kubectl exec -i -n $ns gardeners-db-0 -- sh -c 'psql -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-${POSTGRES_USER:-postgres}}" -At'; }
gpod() { kubectl get pods -n $ns --sort-by=.metadata.creationTimestamp --no-headers | awk '$1 ~ /^grove-[a-f0-9]+-/ && $1 !~ /-db-/ {p=$1} END{print p}'; }

kubectl get nodes >/dev/null 2>&1 || { echo "STOP: cluster unreachable, nothing changed"; exit 1; }

echo "===== STATE ====="
echo "curator lines in $pf: $(grep -c 'curator:' $pf)"
echo "git: $(git status -sb | head -1)"
kubectl get pods -n $ns --no-headers | grep -E '^grove-[a-f0-9]+-' | grep -v -e '-db-' | awk '{print "  "$1,$2,$3,"restarts="$4}'
echo "smoke users now: $(echo "SELECT count(*) FROM \"user\" WHERE email LIKE 'smoke-%@example.test';" | dbq)"

echo "===== A. READ-ONLY CHECKS ====="
echo "rollout status on a Rollout:"; kubectl rollout status rollout/grove -n $ns --timeout=15s 2>&1 | head -2
echo "grove/.dockerignore lines with bak: $(grep -c 'bak' grove/.dockerignore 2>/dev/null)"
echo "ingress-ready in pinned manifest:"; grep -n -B1 -A1 'ingress-ready' /tmp/ing-v1151.yaml 2>&1 | head -8
echo "Tiltfile sops/infra lines:"; grep -nE 'sops|infra/dev' Tiltfile | cut -c1-170
echo "sops -d users:"; git grep -nE 'sops -d' -- . ':!*.sops.yaml' | cut -c1-170 | head -6

echo "===== B. GROVE ROLES ====="
if grep -q 'curator:' $pf; then echo "curator already present, no edit made"; else
python3 - <<'PY'
p='grove/config/permissions.config.ts'
s=open(p,newline='').read()
e='\r\n' if '\r\n' in s else '\n'
m='const PERMISSIONS: Record<string, string[]> = {'+e
add=("  curator: ['listSpecimen', 'viewSpecimen', 'addSpecimen', 'editSpecimen', 'delSpecimen'],"+e
"  botanist: ['listSpecimen', 'viewSpecimen'],"+e
"  apprentice: ['listSpecimen', 'viewSpecimen'],"+e
"  caretaker: ['listSpecimen', 'viewSpecimen'],"+e)
assert m in s, 'insertion point not found, file not changed'
open(p,'w',newline='').write(s.replace(m,m+add,1))
print('edited')
PY
fi
git diff --stat -- $pf; git diff -- $pf | cut -c1-150

grep -q 'curator:' $pf || { echo "edit not in place, no rebuild"; exit 1; }
[ "$(pgrep -fc '^tilt up')" -eq 1 ] || { echo "Tilt not running, no rebuild or tests"; exit 1; }

old=$(gpod); echo "old grove pod: $old"
tilt trigger grove
for i in $(seq 1 60); do
  np=$(gpod); rd=$(kubectl get pod $np -n $ns -o jsonpath='{.status.containerStatuses[0].ready}' 2>/dev/null)
  [ "$np" != "$old" ] && [ "$rd" = "true" ] && break
  sleep 5
done
echo "new grove pod: $np ready=$rd after about $((i*5))s"

ts=$(date +%s); em="smoke-$ts-gr@example.test"; pw="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 16)Aa1!"
rb="{\"email\":\"$em\",\"username\":\"smoke${ts}gr\",\"password\":\"$pw\",\"role\":\"botanist\"}"
lb="{\"email\":\"$em\",\"password\":\"$pw\"}"
echo "register: $(curl -s -m 8 -o /dev/null -w '%{http_code}' -H "$fh" -H 'Content-Type: application/json' -d "$rb" $u/api/v1/auth/register)"
echo "unauthenticated POST /specimen (expect 401): $(curl -s -m 8 -o /dev/null -w '%{http_code}' -X POST -H "$fh" -H 'Content-Type: application/json' -d '{}' $u/api/v1/specimen)"
for r in botanist curator; do
  echo "UPDATE \"user\" SET role='$r' WHERE email='$em';" | dbq >/dev/null
  jar=$(mktemp)
  lc=$(curl -s -m 8 -o /dev/null -w '%{http_code}' -c $jar -H "$fh" -H 'Content-Type: application/json' -d "$lb" $u/api/v1/auth/login)
  pc=$(curl -s -m 8 -o /dev/null -w '%{http_code}' -b $jar -X POST -H "$fh" -H 'Content-Type: application/json' -d '{}' $u/api/v1/specimen)
  echo "  role=$r login=$lc POST /specimen=$pc"
  rm -f $jar
done

echo "===== C. CLEANUP (smoke users only) ====="
c=$(echo "SELECT count(*) FROM \"user\" WHERE email LIKE 'smoke-%@example.test';" | dbq)
echo "smoke users to delete: $c"
if [ "$c" -ge 1 ] && [ "$c" -le 40 ]; then
  printf 'BEGIN;\nDELETE FROM "user" WHERE email LIKE '"'"'smoke-%%@example.test'"'"';\nCOMMIT;\n' | dbq
  echo "smoke users after: $(echo "SELECT count(*) FROM \"user\" WHERE email LIKE 'smoke-%@example.test';" | dbq)"
else echo "count outside 1..40, not deleting"; fi
