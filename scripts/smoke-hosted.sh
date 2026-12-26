#!/usr/bin/env bash
# Hosted smoke test against the public URL.
# Usage:
#   bash scripts/smoke-hosted.sh https://your-domain
#   INSECURE=1 bash scripts/smoke-hosted.sh https://localhost   # local Docker/Caddy CA
set -euo pipefail

BASE="${1:?Usage: bash scripts/smoke-hosted.sh <https://your-domain>}"
BASE="${BASE%/}"
CURL=(curl -sS -m 20)
if [ "${INSECURE:-0}" = "1" ]; then
  CURL+=(-k)
fi

echo "== Frontend =="
"${CURL[@]}" -o /dev/null -w "GET / -> %{http_code}\n" "$BASE/"

echo "== Login (demo organizer) =="
TOKEN="$("${CURL[@]}" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"organizer.demo@eventflow.test","password":"Demo1234"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['token'])")"
echo "login OK"

EID="665a1f2b8c9d4e0012345001"
echo "== Cues =="
CUE="$("${CURL[@]}" "$BASE/api/events/$EID/cues" -H "Authorization: Bearer $TOKEN" \
  | python3 -c "import sys,json; cues=json.load(sys.stdin).get('data') or []; print(cues[0]['_id'] if cues else '')")"
if [ -z "$CUE" ]; then
  echo "No cues found. Seed first: docker compose exec backend npm run seed:demo"
  exit 1
fi
echo "first cue: $CUE"

echo "== Cue reminder email (dispatch log) =="
"${CURL[@]}" -X POST "$BASE/api/events/$EID/cues/$CUE/send-reminder" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  | python3 -c "
import sys,json
b=json.load(sys.stdin); d=b.get('data') or {}; log=d.get('dispatchLog') or []
last=log[-1] if log else {}
print(b.get('message'), '| last dispatch:', last.get('type'), last.get('status'))
assert b.get('success') and last.get('status')=='sent', 'reminder send failed'
"

echo "== Tasks =="
"${CURL[@]}" -X POST "$BASE/api/events/$EID/tasks" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Hosted smoke task","status":"To Do","priority":"High"}' \
  | python3 -c "import sys,json; b=json.load(sys.stdin); print('task create:', b.get('success'))"

echo "== Finance summary =="
"${CURL[@]}" "$BASE/api/events/$EID/finance-summary" -H "Authorization: Bearer $TOKEN" \
  | python3 -c "import sys,json; d=json.load(sys.stdin).get('data') or {}; print('revenue:', d.get('revenue'), 'profit:', d.get('profit'))"

echo "== Socket.IO handshake =="
"${CURL[@]}" "$BASE/socket.io/?EIO=4&transport=polling" | head -c 120; echo

echo "SMOKE OK: $BASE"
