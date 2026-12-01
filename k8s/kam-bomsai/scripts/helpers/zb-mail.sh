#!/usr/bin/env bash
cd /mnt/c/Users/Jay/redash || exit 1
ns=kam-bomsai; fh='Host: frontend.127.0.0.1.sslip.io'; u=http://127.0.0.1:18080
PSQL='psql -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-${POSTGRES_USER:-postgres}}" -At'
gdb() { kubectl exec -i -n $ns gardeners-db-0 -- sh -c "$PSQL"; }
tdb() { kubectl exec -i -n $ns tending-db-0 -- sh -c "$PSQL"; }
mh() { curl -s -m 8 -H 'Host: mailhog.127.0.0.1.sslip.io' "$u$1"; }
lid=""; em=""; jn=""
cleanup() {
  echo "== cleanup =="
  [ -n "$lid" ] && echo "loan rows deleted: $(echo "DELETE FROM loan WHERE id=$lid RETURNING id;" | tdb | head -1)"
  [ -n "$em" ] && echo "smoke users deleted: $(echo "DELETE FROM \"user\" WHERE email='$em' RETURNING id;" | gdb | head -1)"
  [ -n "$jn" ] && kubectl delete job "$jn" -n $ns 2>&1 | head -1
  echo "loans left in candidate window: $(echo "SELECT count(*) FROM loan WHERE \"returnedAt\" IS NULL AND \"dueAt\" < now() + interval '2 days';" | tdb)"
}
trap cleanup EXIT
echo "== preconditions =="
code=$(curl -s -m 5 -o /dev/null -w '%{http_code}' -H "$fh" $u/); echo "ingress: $code"; [ "$code" = "000" ] && { echo "STOP: ingress forward is down"; trap - EXIT; exit 1; }
echo "loan table: $(echo "SELECT to_regclass('loan');" | tdb | head -1)"
cand=$(echo "SELECT count(*) FROM loan WHERE \"returnedAt\" IS NULL AND \"dueAt\" < now() + interval '2 days';" | tdb | head -1)
echo "existing candidate loans: $cand"; [ "$cand" = "0" ] || { echo "STOP: not 0, would email real data"; trap - EXIT; exit 1; }
before=$(mh /api/v2/messages | grep -o '"total":[0-9]*' | head -1); echo "mailhog before: $before"
echo "== create smoke user and loan =="
ts=$(date +%s); em="smoke-$ts-mail@example.test"; pw="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 16)Aa1!"
rb="{\"email\":\"$em\",\"username\":\"smoke${ts}ml\",\"password\":\"$pw\",\"role\":\"botanist\"}"
echo "register: $(curl -s -m 8 -o /dev/null -w '%{http_code}' -H "$fh" -H 'Content-Type: application/json' -d "$rb" $u/api/v1/auth/register)"
uid=$(echo "SELECT id FROM \"user\" WHERE email='$em';" | gdb | head -1); echo "user id: $uid"
case "$uid" in ''|*[!0-9]*) echo "STOP: no numeric user id"; exit 1;; esac
lid=$(echo "INSERT INTO loan (\"specimenId\",\"userId\",\"dueAt\") VALUES (999001,$uid, now() - interval '1 day') RETURNING id;" | tdb | head -1); echo "loan id: $lid"
case "$lid" in ''|*[!0-9]*) echo "STOP: no loan id"; lid=""; exit 1;; esac
echo "== run the job once =="
jn="zb-mail-test-$ts"; kubectl create job "$jn" --from=cronjob/tending-care-reminder -n $ns 2>&1 | head -1
kubectl wait --for=condition=complete job/$jn -n $ns --timeout=240s 2>&1 | head -1
kubectl logs job/$jn -n $ns 2>&1 | grep -E 'care-reminder.job|Error|error' | cut -c1-170 | tail -8
echo "== mailhog after =="
echo "$(mh /api/v2/messages | grep -o '"total":[0-9]*' | head -1)"
mh /api/v2/messages | grep -o '"Subject":\["[^"]*"' | head -3
