# Test Report — api-auth   Branch: api_auth · 2026-12-30 16:25 IST

Summary: Total 22 · Passed 22 · Failed 0 · Inconclusive 0

- Plan commit: 98a8951 · Code under test: 8ddecdd · Runner: Test Execution Engineer · Git Bash on Windows 11, Node v24.14.0, curl 8.19.0
- Prerequisites: `npm install` OK, Helpers block loaded (API_KEY unset, test key qa-Secret-123), one `reset_store` printed `[]`. Cases run in order TC01 → TC22 in one shell session.
- State before TC19 (Notes for the runner): `5,4,1` — matches the plan.
- The plan's "Spec gaps" (invalid priority in a hand-edited file; HEAD /health) are not test cases and were not run.

| ID | Title | Priority | Status |
|---|---|---|---|
| TC01 | GET /health is public | critical | PASS |
| TC02 | List with the correct key | critical | PASS |
| TC03 | Stats on empty store | high | PASS |
| TC04 | Stats counts after seeding | critical | PASS |
| TC05 | Stats ignores query params | medium | PASS |
| TC06 | DELETE /todos/completed | critical | PASS |
| TC07 | Clear completed again / with junk body | high | PASS |
| TC08 | Ids continue after clear completed | medium | PASS |
| TC09 | Round-1/2 regression with key | high | PASS |
| TC10 | Missing key on every route returns 401, no side effects | critical | PASS |
| TC11 | Wrong, empty, wrong-case, partial keys return identical 401 | critical | PASS |
| TC12 | Header name case-insensitive; padded value accepted | medium | PASS |
| TC13 | Auth runs before 404, id check and JSON parse | high | PASS |
| TC14 | Only GET /health is public | medium | PASS |
| TC15 | Route precedence for /stats and /completed | high | PASS |
| TC16 | Key in query, Bearer, cookie or body is rejected | high | PASS |
| TC17 | Duplicate, very long and injection-style header values | high | PASS |
| TC18 | Key is never logged or echoed | high | PASS |
| TC19 | Server refuses to start without API_KEY | critical | PASS |
| TC20 | API_KEY with surrounding spaces is trimmed | medium | PASS |
| TC21 | Stats and clear completed on a round-1 data file | medium | PASS |
| TC22 | README covers every endpoint, key setup, no real key | medium | PASS |

---

## TC01 — GET /health is public · critical

**Status:** PASS

**Notes:** Expected says version must equal the node output; node printed 1.0.0 (in Actual).

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/health"
curl -s -w '\nHTTP %{http_code}\n' -H 'X-API-Key: wrong' "$B/health"
node -p "require('./package.json').version"
```

**Expected:**

Expected:
- Both: `HTTP 200`, body exactly `{"status":"ok","version":"1.0.0"}` (no key needed; a wrong key is ignored here).
- `version` equals the node output (`1.0.0`).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/health"
{"status":"ok","version":"1.0.0"}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -H 'X-API-Key: wrong' "$B/health"
{"status":"ok","version":"1.0.0"}
HTTP 200
node -p "require('./package.json').version"
1.0.0
```

## TC02 — List with the correct key · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos"
```

**Expected:**

Expected: `HTTP 200`, body `[]`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos"
[]
HTTP 200
```

## TC03 — Stats on empty store · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
```

**Expected:**

Expected: `HTTP 200`, body `{"total":0,"done":0,"pending":0,"byPriority":{"low":0,"medium":0,"high":0}}`. All keys present.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
{"total":0,"done":0,"pending":0,"byPriority":{"low":0,"medium":0,"high":0}}
HTTP 200
```

## TC04 — Stats counts after seeding · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"A","priority":"low"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"B","priority":"high","done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"C","done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"D"}'
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
```

**Expected:**

Expected:
- Four POSTs: `HTTP 201`, ids 1, 2, 3, 4.
- Stats: `HTTP 200`, `{"total":4,"done":2,"pending":2,"byPriority":{"low":1,"medium":2,"high":1}}`.

State now: 1 low/open, 2 high/done, 3 medium/done, 4 medium/open.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"A","priority":"low"}'
{"id":1,"title":"A","done":false,"priority":"low","dueDate":null,"createdAt":"2026-12-30T10:51:43.720Z"}
HTTP 201
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"B","priority":"high","done":true}'
{"id":2,"title":"B","done":true,"priority":"high","dueDate":null,"createdAt":"2026-12-30T10:51:43.788Z"}
HTTP 201
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"C","done":true}'
{"id":3,"title":"C","done":true,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:51:43.853Z"}
HTTP 201
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"D"}'
{"id":4,"title":"D","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:51:43.917Z"}
HTTP 201
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
{"total":4,"done":2,"pending":2,"byPriority":{"low":1,"medium":2,"high":1}}
HTTP 200
```

## TC05 — Stats ignores query params · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats?done=true&priority=low&sort=foo"
```

**Expected:**

Expected: `HTTP 200`, same body as TC04 (no filter, and `sort=foo` does not cause a 400).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats?done=true&priority=low&sort=foo"
{"total":4,"done":2,"pending":2,"byPriority":{"low":1,"medium":2,"high":1}}
HTTP 200
```

## TC06 — DELETE /todos/completed · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" "$B/todos/completed"
curl -s -H "$K" "$B/todos" | ids
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/2"
```

**Expected:**

Expected:
- DELETE: `HTTP 200`, body `{"deleted":2}`.
- `ids`: `4,1` (open todos untouched).
- Stats: `{"total":2,"done":0,"pending":2,"byPriority":{"low":1,"medium":1,"high":0}}`.
- GET `/todos/2`: `HTTP 404`, `NOT_FOUND`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" "$B/todos/completed"
{"deleted":2}
HTTP 200
curl -s -H "$K" "$B/todos" | ids
4,1
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
{"total":2,"done":0,"pending":2,"byPriority":{"low":1,"medium":1,"high":0}}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/2"
{"error":{"code":"NOT_FOUND","message":"todo 2 not found"}}
HTTP 404
```

## TC07 — Clear completed again / with junk body · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" "$B/todos/completed"
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" -H 'Content-Type: application/json' -d '{bad' "$B/todos/completed"
curl -s -H "$K" "$B/todos" | ids
```

**Expected:**

Expected:
- Both: `HTTP 200`, body `{"deleted":0}` (same status when nothing is done; body is not parsed, so no `INVALID_JSON`).
- `ids`: still `4,1`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" "$B/todos/completed"
{"deleted":0}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" -H 'Content-Type: application/json' -d '{bad' "$B/todos/completed"
{"deleted":0}
HTTP 200
curl -s -H "$K" "$B/todos" | ids
4,1
```

## TC08 — Ids continue after clear completed · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"E"}'
```

**Expected:**

Expected: `HTTP 201`, `id` 5 (ids 2 and 3 are not reused).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"E"}'
{"id":5,"title":"E","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:51:44.719Z"}
HTTP 201
```

## TC09 — Round-1/2 regression with key · high

**Status:** PASS

**Command:**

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

**Expected:**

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

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H "$K" -H 'Content-Type: application/json' -d '{"priority":"high"}'
{"id":1,"title":"A","done":false,"priority":"high","dueDate":null,"createdAt":"2026-12-30T10:51:43.720Z"}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/4/toggle" -H "$K"
{"id":4,"title":"D","done":true,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:51:43.917Z"}
HTTP 200
curl -s -H "$K" "$B/todos?done=true" | ids
4
curl -s -H "$K" "$B/todos?sort=due" | ids
5,4,1
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/abc"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/999"
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":'
{"error":{"code":"INVALID_JSON","message":"request body is not valid JSON"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"x","priority":"High"}'
{"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos?done=yes"
{"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}}
HTTP 400
```

## TC10 — Missing key on every route returns 401, no side effects · critical

**Status:** PASS

**Command:**

```bash
for mp in 'GET /todos' 'POST /todos' 'GET /todos/1' 'PATCH /todos/1' 'PATCH /todos/1/toggle' 'DELETE /todos/1' 'GET /todos/stats' 'DELETE /todos/completed' 'GET /todos?done=true'; do
  set -- $mp; printf '%-26s ' "$mp"; curl -s -w ' HTTP %{http_code}\n' -X "$1" "$B$2" -H 'Content-Type: application/json' -d '{"title":"x","done":false}'
done
curl -s -H "$K" "$B/todos" | ids
curl -s -H "$K" "$B/todos/stats"; echo
curl -s -H "$K" "$B/todos/1"; echo
```

**Expected:**

Expected:
- Every loop line: `HTTP 401`, `UNAUTHORIZED`.
- With key afterwards: `ids` `5,4,1`; stats `{"total":3,"done":1,"pending":2,"byPriority":{"low":0,"medium":2,"high":1}}`; todo 1 still `"done":false`, `"priority":"high"`, `"title":"A"`. Nothing was created, changed, toggled or deleted.

**Actual:**

```text
for mp in 'GET /todos' 'POST /todos' 'GET /todos/1' 'PATCH /todos/1' 'PATCH /todos/1/toggle' 'DELETE /todos/1' 'GET /todos/stats' 'DELETE /todos/completed' 'GET /todos?done=true'; do
  set -- $mp; printf '%-26s ' "$mp"; curl -s -w ' HTTP %{http_code}\n' -X "$1" "$B$2" -H 'Content-Type: application/json' -d '{"title":"x","done":false}'
done
GET /todos                 {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
POST /todos                {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
GET /todos/1               {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
PATCH /todos/1             {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
PATCH /todos/1/toggle      {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
DELETE /todos/1            {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
GET /todos/stats           {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
DELETE /todos/completed    {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
GET /todos?done=true       {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -H "$K" "$B/todos" | ids
5,4,1
curl -s -H "$K" "$B/todos/stats"; echo
{"total":3,"done":1,"pending":2,"byPriority":{"low":0,"medium":2,"high":1}}
curl -s -H "$K" "$B/todos/1"; echo
{"id":1,"title":"A","done":false,"priority":"high","dueDate":null,"createdAt":"2026-12-30T10:51:43.720Z"}
```

## TC11 — Wrong, empty, wrong-case, partial keys return identical 401 · critical

**Status:** PASS

**Command:**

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

**Expected:**

Expected: every line is exactly
`{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401`
(missing, empty, wrong, wrong case, shorter, longer, inner space). The body must be identical for all, so it does not reveal which case happened.

**Actual:**

```text
curl -s -w ' HTTP %{http_code}\n' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key;' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: wrong-key' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: qa-secret-123' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: QA-SECRET-123' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: qa-Secret-12' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: qa-Secret-1234' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: qa-Secret 123' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
```

## TC12 — Header name case-insensitive; padded value accepted · medium

**Status:** PASS

**Command:**

```bash
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "x-api-key: $KEY" "$B/todos"
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "X-API-KEY: $KEY" "$B/todos"
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "X-API-Key:    $KEY   " "$B/todos"
```

**Expected:**

Expected: all `HTTP 200`. (Spec section 4: Node removes leading/trailing spaces from header values, so the padded value equals the key.)

**Actual:**

```text
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "x-api-key: $KEY" "$B/todos"
HTTP 200
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "X-API-KEY: $KEY" "$B/todos"
HTTP 200
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "X-API-Key:    $KEY   " "$B/todos"
HTTP 200
```

## TC13 — Auth runs before 404, id check and JSON parse · high

**Status:** PASS

**Command:**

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

**Expected:**

Expected:
- No key: all four `HTTP 401 UNAUTHORIZED`.
- With key: `404 NOT_FOUND`, `400 INVALID_ID`, `400 INVALID_JSON`, `404 NOT_FOUND`.

**Actual:**

```text
echo '--- no key ---'
--- no key ---
curl -s -w ' HTTP %{http_code}\n' "$B/nope"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' "$B/todos/abc"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":'
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{}'
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
echo '--- with key ---'
--- with key ---
curl -s -w ' HTTP %{http_code}\n' -H "$K" "$B/nope"
{"error":{"code":"NOT_FOUND","message":"Route GET /nope not found"}} HTTP 404
curl -s -w ' HTTP %{http_code}\n' -H "$K" "$B/todos/abc"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
curl -s -w ' HTTP %{http_code}\n' -H "$K" -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":'
{"error":{"code":"INVALID_JSON","message":"request body is not valid JSON"}} HTTP 400
curl -s -w ' HTTP %{http_code}\n' -H "$K" -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{}'
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}} HTTP 404
```

## TC14 — Only GET /health is public · medium

**Status:** PASS

**Command:**

```bash
for m in POST PUT PATCH DELETE; do
  printf '%-7s no key: ' "$m"; curl -s -w ' HTTP %{http_code}\n' -X "$m" "$B/health"
  printf '%-7s key:    ' "$m"; curl -s -w ' HTTP %{http_code}\n' -X "$m" -H "$K" "$B/health"
done
```

**Expected:**

Expected: every "no key" line `HTTP 401 UNAUTHORIZED`; every "key" line `HTTP 404 NOT_FOUND`.

**Actual:**

```text
for m in POST PUT PATCH DELETE; do
  printf '%-7s no key: ' "$m"; curl -s -w ' HTTP %{http_code}\n' -X "$m" "$B/health"
  printf '%-7s key:    ' "$m"; curl -s -w ' HTTP %{http_code}\n' -X "$m" -H "$K" "$B/health"
done
POST    no key: {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
POST    key:    {"error":{"code":"NOT_FOUND","message":"Route POST /health not found"}} HTTP 404
PUT     no key: {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
PUT     key:    {"error":{"code":"NOT_FOUND","message":"Route PUT /health not found"}} HTTP 404
PATCH   no key: {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
PATCH   key:    {"error":{"code":"NOT_FOUND","message":"Route PATCH /health not found"}} HTTP 404
DELETE  no key: {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
DELETE  key:    {"error":{"code":"NOT_FOUND","message":"Route DELETE /health not found"}} HTTP 404
```

## TC15 — Route precedence for /stats and /completed · high

**Status:** PASS

**Command:**

```bash
for mp in 'GET /todos/completed' 'DELETE /todos/stats' 'PATCH /todos/stats' 'POST /todos/stats' 'PATCH /todos/completed'; do
  set -- $mp
  printf '%-24s key:    ' "$mp"; curl -s -w ' HTTP %{http_code}\n' -X "$1" -H "$K" -H 'Content-Type: application/json' -d '{"done":true}' "$B$2"
  printf '%-24s no key: ' "$mp"; curl -s -w ' HTTP %{http_code}\n' -X "$1" -H 'Content-Type: application/json' -d '{"done":true}' "$B$2"
done
curl -s -H "$K" "$B/todos" | ids
```

**Expected:**

Expected:

| Request | With key | No key |
|---|---|---|
| GET /todos/completed | 400 INVALID_ID | 401 |
| DELETE /todos/stats | 400 INVALID_ID | 401 |
| PATCH /todos/stats | 400 INVALID_ID | 401 |
| POST /todos/stats | 404 NOT_FOUND | 401 |
| PATCH /todos/completed | 400 INVALID_ID | 401 |

Final `ids`: still `5,4,1` (nothing deleted; `DELETE /todos/stats` did not clear anything).

**Actual:**

```text
for mp in 'GET /todos/completed' 'DELETE /todos/stats' 'PATCH /todos/stats' 'POST /todos/stats' 'PATCH /todos/completed'; do
  set -- $mp
  printf '%-24s key:    ' "$mp"; curl -s -w ' HTTP %{http_code}\n' -X "$1" -H "$K" -H 'Content-Type: application/json' -d '{"done":true}' "$B$2"
  printf '%-24s no key: ' "$mp"; curl -s -w ' HTTP %{http_code}\n' -X "$1" -H 'Content-Type: application/json' -d '{"done":true}' "$B$2"
done
GET /todos/completed     key:    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
GET /todos/completed     no key: {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
DELETE /todos/stats      key:    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
DELETE /todos/stats      no key: {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
PATCH /todos/stats       key:    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
PATCH /todos/stats       no key: {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
POST /todos/stats        key:    {"error":{"code":"NOT_FOUND","message":"Route POST /todos/stats not found"}} HTTP 404
POST /todos/stats        no key: {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
PATCH /todos/completed   key:    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
PATCH /todos/completed   no key: {"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -H "$K" "$B/todos" | ids
5,4,1
```

## TC16 — Key in query, Bearer, cookie or body is rejected · high

**Status:** PASS

**Command:**

```bash
curl -s -w ' HTTP %{http_code}\n' "$B/todos?api_key=$KEY"
curl -s -w ' HTTP %{http_code}\n' "$B/todos?X-API-Key=$KEY"
curl -s -w ' HTTP %{http_code}\n' -H "Authorization: Bearer $KEY" "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -H "Cookie: X-API-Key=$KEY" "$B/todos"
curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"x\",\"X-API-Key\":\"$KEY\"}"
```

**Expected:**

Expected: all `HTTP 401 UNAUTHORIZED`. Only the `X-API-Key` header is accepted (spec non-goals).

**Actual:**

```text
curl -s -w ' HTTP %{http_code}\n' "$B/todos?api_key=$KEY"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' "$B/todos?X-API-Key=$KEY"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H "Authorization: Bearer $KEY" "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H "Cookie: X-API-Key=$KEY" "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"x\",\"X-API-Key\":\"$KEY\"}"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
```

## TC17 — Duplicate, very long and injection-style header values · high

**Status:** PASS

**Command:**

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

**Expected:**

Expected:
- First six: `HTTP 401 UNAUTHORIZED`. (Node joins two `X-API-Key` headers as `"k, k"`, which is not the key.) No 500, no stack trace.
- Last: `HTTP 200` (server still up after the long header).

**Actual:**

```text
curl -s -w ' HTTP %{http_code}\n' -H "$K" -H "$K" "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H "$K" -H 'X-API-Key: wrong' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H "X-API-Key: $KEY, $KEY" "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H "X-API-Key: ' OR '1'='1" "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -w ' HTTP %{http_code}\n' -H 'X-API-Key: *' "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
LONG=$(node -e "process.stdout.write('a'.repeat(8000))")
curl -s -w ' HTTP %{http_code}\n' -H "X-API-Key: $LONG" "$B/todos"
{"error":{"code":"UNAUTHORIZED","message":"missing or invalid API key"}} HTTP 401
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "$K" "$B/todos"
HTTP 200
```

## TC18 — Key is never logged or echoed · high

**Status:** PASS

**Command:**

```bash
grep -c -- "$KEY" /tmp/todo-server.log
curl -si -H "$K" "$B/todos" | grep -ci 'qa-secret'
curl -si "$B/health" | grep -ci 'qa-secret'
curl -si -H 'X-API-Key: probe-xyz-789' "$B/todos" | grep -c 'probe-xyz-789'
grep -c -- "$KEY" data/todos.json
```

**Expected:**

Expected: every command prints `0`. The key does not appear in the server log, in any response header or body (success, health, or 401), or in the data file.

**Actual:**

```text
grep -c -- "$KEY" /tmp/todo-server.log
0
curl -si -H "$K" "$B/todos" | grep -ci 'qa-secret'
0
curl -si "$B/health" | grep -ci 'qa-secret'
0
curl -si -H 'X-API-Key: probe-xyz-789' "$B/todos" | grep -c 'probe-xyz-789'
0
grep -c -- "$KEY" data/todos.json
0
```

### State before TC19 (from "Notes for the runner")

**Command:** `curl -s -H "$K" "$B/todos" | ids`

**Expected:** `5,4,1`

**Actual:**

```text
curl -s -H "$K" "$B/todos" | ids
5,4,1
```

## TC19 — Server refuses to start without API_KEY · critical

**Status:** PASS

**Notes:** Expected asks that each log names API_KEY; grep counts are in Actual. The three logs were read after the run and are appended under "log contents".

**Command:**

```bash
stop_server
(unset API_KEY; timeout 10 npm start > /tmp/nokey1.log 2>&1); echo "unset exit=$?"
API_KEY= timeout 10 npm start > /tmp/nokey2.log 2>&1; echo "empty exit=$?"
API_KEY='   ' timeout 10 npm start > /tmp/nokey3.log 2>&1; echo "spaces exit=$?"
grep -c 'API_KEY' /tmp/nokey1.log /tmp/nokey2.log /tmp/nokey3.log
curl -s -o /dev/null -w 'health=%{http_code}\n' "$B/health"
stop_server
```

**Expected:**

Expected:
- All three exits are non-zero and **not** `124` (the process exited by itself).
- Each log has at least one line naming `API_KEY` (count `>= 1` for each file).
- `health=000` (nothing listening on port 3000).

**Actual:**

```text
stop_server
(unset API_KEY; timeout 10 npm start > /tmp/nokey1.log 2>&1); echo "unset exit=$?"
unset exit=1
API_KEY= timeout 10 npm start > /tmp/nokey2.log 2>&1; echo "empty exit=$?"
empty exit=1
API_KEY='   ' timeout 10 npm start > /tmp/nokey3.log 2>&1; echo "spaces exit=$?"
spaces exit=1
grep -c 'API_KEY' /tmp/nokey1.log /tmp/nokey2.log /tmp/nokey3.log
/tmp/nokey1.log:1
/tmp/nokey2.log:1
/tmp/nokey3.log:1
curl -s -o /dev/null -w 'health=%{http_code}\n' "$B/health"
health=000
stop_server
--- log contents (read after the run)
$ cat /tmp/nokey1.log

> todo-api@1.0.0 start
> node src/server.js

Failed to start: API_KEY environment variable is not set. Example: API_KEY=your-key npm start
$ cat /tmp/nokey2.log

> todo-api@1.0.0 start
> node src/server.js

Failed to start: API_KEY environment variable is not set. Example: API_KEY=your-key npm start
$ cat /tmp/nokey3.log

> todo-api@1.0.0 start
> node src/server.js

Failed to start: API_KEY environment variable is not set. Example: API_KEY=your-key npm start
```

## TC20 — API_KEY with surrounding spaces is trimmed · medium

**Status:** PASS

**Command:**

```bash
API_KEY="  $KEY  " npm start > /tmp/todo-server.log 2>&1 & sleep 2
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "$K" "$B/todos"
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "X-API-Key:   $KEY  " "$B/todos"
stop_server
```

**Expected:**

Expected: both `HTTP 200`.

**Actual:**

```text
API_KEY="  $KEY  " npm start > /tmp/todo-server.log 2>&1 & sleep 2
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "$K" "$B/todos"
HTTP 200
curl -s -o /dev/null -w 'HTTP %{http_code}\n' -H "X-API-Key:   $KEY  " "$B/todos"
HTTP 200
stop_server
```

## TC21 — Stats and clear completed on a round-1 data file · medium

**Status:** PASS

**Notes:** Cleanup from the plan (reset_store printed [], then stop_server) ran after the case and is in Actual.

**Command:**

```bash
stop_server
node -e "require('fs').writeFileSync('data/todos.json', JSON.stringify({nextId:4,todos:[{id:1,title:'old a',done:true,createdAt:'2026-01-01T00:00:00.000Z'},{id:2,title:'old b',done:false,createdAt:'2026-01-02T00:00:00.000Z'},{id:3,title:'new',done:false,priority:'low',dueDate:null,createdAt:'2026-01-03T00:00:00.000Z'}]}))"
start_server
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" "$B/todos/completed"
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"next"}'
```

**Expected:**

Expected:
- Stats 1: `HTTP 200`, `{"total":3,"done":1,"pending":2,"byPriority":{"low":1,"medium":2,"high":0}}` (old todos count as medium).
- DELETE: `HTTP 200`, `{"deleted":1}`.
- Stats 2: `{"total":2,"done":0,"pending":2,"byPriority":{"low":1,"medium":1,"high":0}}`.
- POST: `HTTP 201`, `id` 4.

Cleanup: `reset_store` (prints `[]`), then `stop_server`.

**Actual:**

```text
stop_server
node -e "require('fs').writeFileSync('data/todos.json', JSON.stringify({nextId:4,todos:[{id:1,title:'old a',done:true,createdAt:'2026-01-01T00:00:00.000Z'},{id:2,title:'old b',done:false,createdAt:'2026-01-02T00:00:00.000Z'},{id:3,title:'new',done:false,priority:'low',dueDate:null,createdAt:'2026-01-03T00:00:00.000Z'}]}))"
start_server
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
{"total":3,"done":1,"pending":2,"byPriority":{"low":1,"medium":2,"high":0}}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -X DELETE -H "$K" "$B/todos/completed"
{"deleted":1}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -H "$K" "$B/todos/stats"
{"total":2,"done":0,"pending":2,"byPriority":{"low":1,"medium":1,"high":0}}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' -d '{"title":"next"}'
{"id":4,"title":"next","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:52:06.560Z"}
HTTP 201
echo "--- cleanup (from plan)"
--- cleanup (from plan)
reset_store
[]
stop_server
```

## TC22 — README covers every endpoint, key setup, no real key · medium

**Status:** PASS

**Notes:** Manual read (last bullet of Expected): README line 51 "Exception: `GET /health` is public and needs no key." and line 49 "A missing, empty or wrong key returns `401` with code `UNAUTHORIZED`." Both present. grep output appended under "manual read evidence".

**Command:**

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

**Expected:**

Expected:
- Endpoint table rows: `9`.
- Each of the 9 curl patterns: count `>= 1` (one example per endpoint).
- Git Bash and PowerShell key setup lines, `X-API-Key`, `UNAUTHORIZED`, `/health`: each `>= 1`.
- `qa-secret`: `0` (only the placeholder `your-key` is used).
- Manual read: README says `/health` needs no key, and that a missing/empty/wrong key returns 401.

**Actual:**

```text
grep -cE '^\| `(GET|POST|PATCH|DELETE)` \| `/' README.md
9
for p in 'curl "$B/health"' 'curl -X POST "$B/todos"' 'curl "$B/todos" -H "$K"' 'curl "$B/todos/stats"' 'curl -X DELETE "$B/todos/completed"' 'curl "$B/todos/1"' 'curl -X PATCH "$B/todos/1" ' 'curl -X PATCH "$B/todos/1/toggle"' 'curl -X DELETE "$B/todos/1"'; do
  printf '%-40s ' "$p"; grep -cF -- "$p" README.md
done
curl "$B/health"                         1
curl -X POST "$B/todos"                  1
curl "$B/todos" -H "$K"                  1
curl "$B/todos/stats"                    1
curl -X DELETE "$B/todos/completed"      1
curl "$B/todos/1"                        1
curl -X PATCH "$B/todos/1"               1
curl -X PATCH "$B/todos/1/toggle"        1
curl -X DELETE "$B/todos/1"              1
grep -cF 'API_KEY=your-key npm start' README.md
1
grep -cF '$env:API_KEY="your-key"' README.md
1
grep -cF 'X-API-Key' README.md
5
grep -cF 'UNAUTHORIZED' README.md
2
grep -cF '/health' README.md
3
grep -ci 'qa-secret' README.md
0
--- manual read evidence
$ grep -niE 'health|401|missing|empty|wrong|no key|without' README.md
30:If `API_KEY` is not set (or is empty), the server prints an error and exits.
37:| `TODOS_FILE` | no | `./data/todos.json` | Path to the JSON data file. Created on first start if missing. |
39:To start with an empty store, stop the server, delete the data file, and start again.
49:- A missing, empty or wrong key returns `401` with code `UNAUTHORIZED`.
51:- Exception: `GET /health` is public and needs no key.
81:| `GET` | `/health` | Health check and app version (no key needed) | `200` |
94:- `sort=due`: earliest due date first, todos without a due date last.
105:Health (no key):
108:curl "$B/health"
175:| `UNAUTHORIZED` | 401 | Missing, empty or wrong `X-API-Key` |
```
