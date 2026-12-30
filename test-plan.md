# Test Plan: api-auth (round 3)

- Branch: `api_auth`
- Spec: `docs/spec-api-auth.md` (builds on `docs/spec-todo-api.md` and `docs/spec-todo-enhancements.md`)
- Code under test: commit `8ddecdd`
- Author: QA Engineer
- Runner: Test Execution Engineer
- Shell: Git Bash on Windows. All commands are bash and ASCII-only.
- This file replaces the round-2 plan (still in git history, commit `24fc3cd`). TC09 keeps a round-1/round-2 regression subset with the key.

## Prerequisites

| Item | Command / value |
|---|---|
| Node | Node 18+ to run the server (this machine has Node 24). Check: `node -v` |
| Get code | `cd /f/Solo_development && git fetch origin && git checkout api_auth && git pull` |
| Install | `npm install` |
| Start | `API_KEY=qa-Secret-123 npm start` (port 3000). Use the `start_server` helper below. |
| Base URL | `http://localhost:3000` |
| Test key | `qa-Secret-123` (test-only value; mixed case on purpose for TC11) |
| Scratch folder | `mkdir -p data/qa` (`data/` is in `.gitignore`) |

### Helpers (paste once into the shell)

```bash
unset API_KEY
export B=http://localhost:3000
export KEY='qa-Secret-123'
export K="X-API-Key: $KEY"
stop_server() { PID=$(netstat -ano | grep ':3000 ' | grep LISTENING | awk '{print $5}' | head -1); [ -n "$PID" ] && taskkill //PID "$PID" //F > /dev/null; sleep 1; }
start_server() { API_KEY="$KEY" npm start > /tmp/todo-server.log 2>&1 & sleep 2; }
reset_store() { stop_server; rm -f data/todos.json; start_server; curl -s -H "$K" "$B/todos"; echo; }
ids() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).map(t=>t.id).join(',')))"; }
```

- `unset API_KEY` makes sure the shell does not leak a key into TC19.
- `stop_server` kills only the process listening on port 3000. Do not kill all `node.exe` processes.
- `reset_store` must print `[]`.
- `ids` prints the ids of a JSON array in order, for example `5,4,1`.

### How to run the plan

1. Run `reset_store` once before TC01.
2. Run the cases **in order, TC01 to TC22**. Phase A (TC01-TC18) builds state step by step. Phase B (TC19-TC22) restarts the server or reads files.
3. Each curl prints the body, then `HTTP <status>`.
4. Check `status` and `error.code`. Except for TC11, do not fail a case only because `error.message` text differs.
5. Every 401 body is exactly `{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}}`.

## Summary

| ID | Title | Type | Priority |
|---|---|---|---|
| TC01 | GET /health is public and returns version | Happy | critical |
| TC02 | List with the correct key | Happy | critical |
| TC03 | Stats on empty store: all zeros, all keys | Edge (empty) | high |
| TC04 | Stats counts after seeding | Happy | critical |
| TC05 | Stats ignores query params | Edge | medium |
| TC06 | DELETE /todos/completed removes only done todos | Happy | critical |
| TC07 | Clear completed again / with junk body returns deleted 0 | Edge | high |
| TC08 | Ids continue after clear completed | Edge | medium |
| TC09 | Round-1/2 regression with key | Regression | high |
| TC10 | Missing key on every route returns 401, no side effects | Security (auth) | critical |
| TC11 | Wrong, empty, wrong-case, partial keys return identical 401 | Security (auth) | critical |
| TC12 | Header name is case-insensitive; padded value accepted | Edge | medium |
| TC13 | Auth runs before 404, id check and JSON parse | Error (401/404/400) | high |
| TC14 | Only GET /health is public | Error (401/404) | medium |
| TC15 | Route precedence for /stats and /completed | Error (400/404) | high |
| TC16 | Key in query, Bearer, cookie or body is rejected | Security (auth) | high |
| TC17 | Duplicate, very long and injection-style header values | Security (injection) | high |
| TC18 | Key is never logged or echoed | Security | high |
| TC19 | Server refuses to start without API_KEY | Error | critical |
| TC20 | API_KEY with surrounding spaces is trimmed | Edge | medium |
| TC21 | Stats and clear completed on a round-1 data file | Edge (compat) | medium |
| TC22 | README covers every endpoint, key setup, no real key | Docs | medium |

**22 cases: 7 critical, 8 high, 7 medium.**

---

## Phase A - server running with the key

Precondition: `reset_store` printed `[]`.

### TC01 - GET /health is public - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/health"
curl -s -w '\nHTTP %{http_code}\n' -H 'X-API-Key: wrong' "$B/health"
node -p "require('./package.json').version"
```

Expected:
- Both: `HTTP 200`, body exactly `{"status":"ok","version":"1.0.0"}` (no key needed; a wrong key is ignored here).
- `version` equals the node output (`1.0.0`).

### TC02 - List with the correct key - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos"
```

Expected: `HTTP 200`, body `[]`.

### TC03 - Stats on empty store - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
```

Expected: `HTTP 200`, body `{"total":0,"done":0,"pending":0,"byPriority":{"low":0,"medium":0,"high":0}}`. All keys present.

### TC04 - Stats counts after seeding - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"A","priority":"low"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"B","priority":"high","done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"C","done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"D"}'
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
```

Expected:
- Four POSTs: `HTTP 201`, ids 1, 2, 3, 4.
- Stats: `HTTP 200`, `{"total":4,"done":2,"pending":2,"byPriority":{"low":1,"medium":2,"high":1}}`.

State now: 1 low/open, 2 high/done, 3 medium/done, 4 medium/open.

### TC05 - Stats ignores query params - medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats?done=true&priority=low&sort=foo"
```

Expected: `HTTP 200`, same body as TC04 (no filter, and `sort=foo` does not cause a 400).

### TC06 - DELETE /todos/completed - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" "$B/todos/completed"
curl -s -H "$K" "$B/todos" | ids
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/2"
```

Expected:
- DELETE: `HTTP 200`, body `{"deleted":2}`.
- `ids`: `4,1` (open todos untouched).
- Stats: `{"total":2,"done":0,"pending":2,"byPriority":{"low":1,"medium":1,"high":0}}`.
- GET `/todos/2`: `HTTP 404`, `NOT_FOUND`.

### TC07 - Clear completed again / with junk body - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" "$B/todos/completed"
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" -H 'Content-Type: application/json' -d '{bad' "$B/todos/completed"
curl -s -H "$K" "$B/todos" | ids
```

Expected:
- Both: `HTTP 200`, body `{"deleted":0}` (same status when nothing is done; body is not parsed, so no `INVALID_JSON`).
- `ids`: still `4,1`.

### TC08 - Ids continue after clear completed - medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"E"}'
```

Expected: `HTTP 201`, `id` 5 (ids 2 and 3 are not reused).

### TC09 - Round-1/2 regression with key - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H "$K" -H 'Content-Type: application/json' -d '{"priority":"high"}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/4/toggle" -H "$K"
curl -s -H "$K" "$B/todos?done=true" | ids
curl -s -H "$K" "$B/todos?sort=due" | ids
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/abc"
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/999"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"x","priority":"High"}'
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos?done=yes"
```

Expected, in order:
1. `HTTP 200`, todo 1 `priority` "high", other fields unchanged.
2. `HTTP 200`, todo 4 `done` true.
3. `ids`: `4`.
4. `ids`: `5,4,1` (all dueDate null, so same as newest first).
5. `HTTP 400 INVALID_ID`
6. `HTTP 404 NOT_FOUND`
7. `HTTP 400 INVALID_JSON`
8. `HTTP 400 VALIDATION_ERROR`
9. `HTTP 400 VALIDATION_ERROR`

State now: 1 high/open, 4 medium/done, 5 medium/open.

### TC10 - Missing key on every route returns 401, no side effects - critical

```bash
for mp in 'GET /todos' 'POST /todos' 'GET /todos/1' 'PATCH /todos/1' 'PATCH /todos/1/toggle' 'DELETE /todos/1' 'GET /todos/stats' 'DELETE /todos/completed' 'GET /todos?done=true'; do
  set -- $mp; printf '%-26s ' "$mp"; curl -s -w ' HTTP %{http_code}\n' -X "$1" "$B$2" -H 'Content-Type: application/json' -d '{"title":"x","done":false}'
done
curl -s -H "$K" "$B/todos" | ids
curl -s -H "$K" "$B/todos/stats"; echo
curl -s -H "$K" "$B/todos/1"; echo
```

Expected:
- Every loop line: `HTTP 401`, `UNAUTHORIZED`.
- With key afterwards: `ids` `5,4,1`; stats `{"total":3,"done":1,"pending":2,"byPriority":{"low":0,"medium":2,"high":1}}`; todo 1 still `"done":false`, `"priority":"high"`, `"title":"A"`. Nothing was created, changed, toggled or deleted.

### TC11 - Wrong, empty, wrong-case, partial keys return identical 401 - critical

```bash
curl -s -w ' HTTP %{http_code}\n' "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key;' "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: wrong-key' "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: qa-secret-123' "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: QA-SECRET-123' "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: qa-Secret-12' "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: qa-Secret-1234' "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: qa-Secret 123' "$B/todos"
```

Expected: every line is exactly
`{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401`
(missing, empty, wrong, wrong case, shorter, longer, inner space). The body must be identical for all, so it does not reveal which case happened.

### TC12 - Header name case-insensitive; padded value accepted - medium

```bash
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "x-api-key: $KEY" "$B/todos"
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "X-API-KEY: $KEY" "$B/todos"
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "X-API-Key:    $KEY   " "$B/todos"
```

Expected: all `HTTP 200`. (Spec section 4: Node removes leading/trailing spaces from header values, so the padded value equals the key.)

### TC13 - Auth runs before 404, id check and JSON parse - high

```bash
echo '--- no key ---'
curl -s -w ' HTTP %{http_code}\n' "$B/nope"
curl -s -w ' HTTP %{http_code}\n' "$B/todos/abc"
curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w ' HTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{}'
echo '--- with key ---'
curl -s -w ' HTTP %{http_code}\n' -H "$K" "$B/nope"
curl -s -w ' HTTP %{http_code}\n' -H "$K" "$B/todos/abc"
curl -s -w ' HTTP %{http_code}\n' -H "$K" -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w ' HTTP %{http_code}\n' -H "$K" -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{}'
```

Expected:
- No key: all four `HTTP 401 UNAUTHORIZED`.
- With key: `404 NOT_FOUND`, `400 INVALID_ID`, `400 INVALID_JSON`, `404 NOT_FOUND`.

### TC14 - Only GET /health is public - medium

```bash
for m in POST PUT PATCH DELETE; do
  printf '%-7s no key: ' "$m"; curl -s -w ' HTTP %{http_code}\n' -X "$m" "$B/health"
  printf '%-7s key:    ' "$m"; curl -s -w ' HTTP %{http_code}\n' -X "$m" -H "$K" "$B/health"
done
```

Expected: every "no key" line `HTTP 401 UNAUTHORIZED`; every "key" line `HTTP 404 NOT_FOUND`.

### TC15 - Route precedence for /stats and /completed - high

```bash
for mp in 'GET /todos/completed' 'DELETE /todos/stats' 'PATCH /todos/stats' 'POST /todos/stats' 'PATCH /todos/completed'; do
  set -- $mp
  printf '%-24s key:    ' "$mp"; curl -s -w ' HTTP %{http_code}\n' -X "$1" -H "$K" -H 'Content-Type: application/json' -d '{"done":true}' "$B$2"
  printf '%-24s no key: ' "$mp"; curl -s -w ' HTTP %{http_code}\n' -X "$1" -H 'Content-Type: application/json' -d '{"done":true}' "$B$2"
done
curl -s -H "$K" "$B/todos" | ids
```

Expected:

| Request | With key | No key |
|---|---|---|
| GET /todos/completed | 400 INVALID_ID | 401 |
| DELETE /todos/stats | 400 INVALID_ID | 401 |
| PATCH /todos/stats | 400 INVALID_ID | 401 |
| POST /todos/stats | 404 NOT_FOUND | 401 |
| PATCH /todos/completed | 400 INVALID_ID | 401 |

Final `ids`: still `5,4,1` (nothing deleted; `DELETE /todos/stats` did not clear anything).

## Security

### TC16 - Key in query, Bearer, cookie or body is rejected - high

```bash
curl -s -w ' HTTP %{http_code}\n' "$B/todos?api_key=$KEY"
curl -s -w ' HTTP %{http_code}\n' "$B/todos?X-API-Key=$KEY"
curl -s -w ' HTTP %{http_code}\n' -H "Authorization: Bearer $KEY" "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H "Cookie: X-API-Key=$KEY" "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"x\",\"X-API-Key\":\"$KEY\"}"
```

Expected: all `HTTP 401 UNAUTHORIZED`. Only the `X-API-Key` header is accepted (spec non-goals).

### TC17 - Duplicate, very long and injection-style header values - high

```bash
curl -s -w ' HTTP %{http_code}\n' -H "$K" -H "$K" "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H "$K" -H 'X-API-Key: wrong' "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H "X-API-Key: $KEY, $KEY" "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H "X-API-Key: ' OR '1'='1" "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: *' "$B/todos"
LONG=$(node -e "process.stdout.write('a'.repeat(8000))")
curl -s -w ' HTTP %{http_code}\n' -H "X-API-Key: $LONG" "$B/todos"
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "$K" "$B/todos"
```

Expected:
- First six: `HTTP 401 UNAUTHORIZED`. (Node joins two `X-API-Key` headers as `"k, k"`, which is not the key.) No 500, no stack trace.
- Last: `HTTP 200` (server still up after the long header).

### TC18 - Key is never logged or echoed - high

```bash
grep -c -- "$KEY" /tmp/todo-server.log
curl -si -H "$K" "$B/todos" | grep -ci 'qa-secret'
curl -si "$B/health" | grep -ci 'qa-secret'
curl -si -H 'X-API-Key: probe-xyz-789' "$B/todos" | grep -c 'probe-xyz-789'
grep -c -- "$KEY" data/todos.json
```

Expected: every command prints `0`. The key does not appear in the server log, in any response header or body (success, health, or 401), or in the data file.

---

## Phase B - restarts and files

### TC19 - Server refuses to start without API_KEY - critical

`timeout` stops the command if the server wrongly starts; exit `124` then means FAIL.

```bash
stop_server
(unset API_KEY; timeout 10 npm start > /tmp/nokey1.log 2>&1); echo "unset exit=$?"
API_KEY= timeout 10 npm start > /tmp/nokey2.log 2>&1; echo "empty exit=$?"
API_KEY='   ' timeout 10 npm start > /tmp/nokey3.log 2>&1; echo "spaces exit=$?"
grep -c 'API_KEY' /tmp/nokey1.log /tmp/nokey2.log /tmp/nokey3.log
curl -s -o /dev/null -w 'health=%{http_code}\n' "$B/health"
stop_server
```

Expected:
- All three exits are non-zero and **not** `124` (the process exited by itself).
- Each log has at least one line naming `API_KEY` (count `>= 1` for each file).
- `health=000` (nothing listening on port 3000).

### TC20 - API_KEY with surrounding spaces is trimmed - medium

```bash
API_KEY="  $KEY  " npm start > /tmp/todo-server.log 2>&1 & sleep 2
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "$K" "$B/todos"
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "X-API-Key:   $KEY  " "$B/todos"
stop_server
```

Expected: both `HTTP 200`.

### TC21 - Stats and clear completed on a round-1 data file - medium

```bash
stop_server
node -e "require('fs').writeFileSync('data/todos.json', JSON.stringify({nextId:4,todos:[{id:1,title:'old a',done:true,createdAt:'2026-01-01T00:00:00.000Z'},{id:2,title:'old b',done:false,createdAt:'2026-01-02T00:00:00.000Z'},{id:3,title:'new',done:false,priority:'low',dueDate:null,createdAt:'2026-01-03T00:00:00.000Z'}]}))"
start_server
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" "$B/todos/completed"
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"next"}'
```

Expected:
- Stats 1: `HTTP 200`, `{"total":3,"done":1,"pending":2,"byPriority":{"low":1,"medium":2,"high":0}}` (old todos count as medium).
- DELETE: `HTTP 200`, `{"deleted":1}`.
- Stats 2: `{"total":2,"done":0,"pending":2,"byPriority":{"low":1,"medium":1,"high":0}}`.
- POST: `HTTP 201`, `id` 4.

Cleanup: `reset_store` (prints `[]`), then `stop_server`.

### TC22 - README covers every endpoint, key setup, no real key - medium

Static checks on `README.md` (no server needed).

```bash
grep -cE '^\| `(GET|POST|PATCH|DELETE)` \| `/' README.md
for p in 'curl "$B/health"' 'curl -X POST "$B/todos"' 'curl "$B/todos" -H "$K"' 'curl "$B/todos/stats"' 'curl -X DELETE "$B/todos/completed"' 'curl "$B/todos/1"' 'curl -X PATCH "$B/todos/1" ' 'curl -X PATCH "$B/todos/1/toggle"' 'curl -X DELETE "$B/todos/1"'; do
  printf '%-40s ' "$p"; grep -cF -- "$p" README.md
done
grep -cF 'API_KEY=your-key npm start' README.md
grep -cF '$env:API_KEY="your-key"' README.md
grep -cF 'X-API-Key' README.md
grep -cF 'UNAUTHORIZED' README.md
grep -cF '/health' README.md
grep -ci 'qa-secret' README.md
```

Expected:
- Endpoint table rows: `9`.
- Each of the 9 curl patterns: count `>= 1` (one example per endpoint).
- Git Bash and PowerShell key setup lines, `X-API-Key`, `UNAUTHORIZED`, `/health`: each `>= 1`.
- `qa-secret`: `0` (only the placeholder `your-key` is used).
- Manual read: README says `/health` needs no key, and that a missing/empty/wrong key returns 401.

---

## Spec gaps (for Architect, not failures)

- A hand-edited data file with an invalid `priority` (for example `"urgent"`) is not covered by any spec. `src/stats.js` would add an extra `byPriority` key with value `null` (NaN in JSON). No case tests this; flagging only.
- `HEAD /health`: Express answers HEAD with the GET handler, so it is public too. The spec says only GET is public. Not tested; flagging only.

## Notes for the runner

- If a Phase A id or count is off, an earlier case created, changed or deleted a todo. Note which case; later mismatches with otherwise correct behaviour are knock-on effects, not separate bugs.
- Expected state before TC19: `curl -s -H "$K" "$B/todos" | ids` prints `5,4,1`.
