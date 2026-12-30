# Test Report — todo-api   Branch: feature/todo-api · 2026-12-30 15:10 IST

Summary: Total 32 · Passed 23 · Failed 6 · Inconclusive 3

- Plan commit: 0b9d201 (test: plan for todo-api) · Runner: Test Execution Engineer · Git Bash on Windows 11, Node v24.14.0, curl 8.19.0
- Prerequisites: npm install OK (0 vulnerabilities), one reset, `GET /todos` printed `[]`. Cases run in order TC01 → TC32.
- **Root cause of all FAIL/INCONCLUSIVE results is in the test commands / shell, not the app.** No app defect was confirmed. Details per case.
  - TC12 and TC17 send raw UTF-8 in `curl -d`; Git Bash corrupts it. TC12 then created an extra todo (id 5), so every later expected id is off by one (TC15, TC16, TC19, TC28, TC29, TC30).
  - TC24 `-1`: node parses `-1` as a CLI option.
- Actual final state before TC32: ids 1,3,4,5,6,7,8,9,10,11,12 (expected 1,3,…,11). Shift starts at TC12.

| ID | Title | Priority | Status |
|---|---|---|---|
| TC01 | List on empty store | critical | PASS |
| TC02 | Create todo with title only | critical | PASS |
| TC03 | Create with trimmed title and done=true | high | PASS |
| TC04 | List returns all, sorted by id | critical | PASS |
| TC05 | Get one by id | critical | PASS |
| TC06 | PATCH done only | critical | PASS |
| TC07 | PATCH ignores id, createdAt, unknown fields | high | PASS |
| TC08 | Delete todo | critical | PASS |
| TC09 | Delete same id again | high | PASS |
| TC10 | Id is not reused after delete | high | PASS |
| TC11 | Data and nextId survive restart | high | PASS |
| TC12 | Whitespace-only title | high | INCONCLUSIVE |
| TC13 | Empty-string title | medium | PASS |
| TC14 | Missing title | high | PASS |
| TC15 | Title 200 vs 201 ASCII chars | high | FAIL |
| TC16 | Title 200 vs 201 emoji (code points) | high | FAIL |
| TC17 | Unicode title round-trip | medium | INCONCLUSIVE |
| TC18 | Body is null / array / string | medium | PASS |
| TC19 | Wrong types, no coercion | high | FAIL |
| TC20 | Malformed JSON | high | PASS |
| TC21 | Wrong Content-Type on POST | medium | PASS |
| TC22 | Empty PATCH / only unknown fields | medium | PASS |
| TC23 | Invalid PATCH does not change data | high | PASS |
| TC24 | Malformed ids → INVALID_ID | high | INCONCLUSIVE |
| TC25 | Missing ids → 404 | high | PASS |
| TC26 | Check order on /todos/:id | medium | PASS |
| TC27 | Unknown route and PUT | medium | PASS |
| TC28 | Injection / path traversal in :id | critical | FAIL |
| TC29 | Prototype pollution in body | high | FAIL |
| TC30 | Stored HTML/script payload | medium | FAIL |
| TC31 | Oversized body | low | PASS |
| TC32 | Corrupt data file at startup | medium | PASS |

---

## TC01 — List on empty store · critical

**Status:** PASS

**Notes:** The data-file check (`cat data/todos.json`) is written inside Expected, not in the command block, so it was not in the main run. I ran it afterwards on a fresh reset (same precondition); output is appended to Actual.

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

**Expected:**

Expected: `HTTP 200`, body `[]`. File `data/todos.json` exists and contains `{"nextId":1,"todos":[]}` (formatting may differ): `cat data/todos.json`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
[]
HTTP 200
--- data-file check (run after, fresh reset)
rm -f data/todos.json
npm start > /tmp/todo-server.log 2>&1 &
sleep 2
curl -s -w "\nHTTP %{http_code}\n" "$B/todos"
[]
HTTP 200
cat data/todos.json; echo
{
  "nextId": 1,
  "todos": []
}
PID=$(netstat -ano | grep ":3000 " | grep LISTENING | awk "{print \$5}" | head -1); [ -n "$PID" ] && taskkill //PID "$PID" //F
SUCCESS: The process with PID 19900 has been terminated.
rm -f data/todos.json
```

## TC02 — Create todo with title only · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Buy milk"}'
```

**Expected:**

Expected: `HTTP 201`. Body:
`{"id":1,"title":"Buy milk","done":false,"createdAt":"<ISO UTC>"}`
- Exactly these 4 keys.
- `createdAt` matches the ISO regex in "How to run". **Write down this `createdAt` value** — TC07 checks it.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Buy milk"}'
{"id":1,"title":"Buy milk","done":false,"createdAt":"2026-12-30T09:35:38.591Z"}
HTTP 201
```

## TC03 — Create with trimmed title and done=true · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"  Walk dog  ","done":true}'
```

**Expected:**

Expected: `HTTP 201`. Body `{"id":2,"title":"Walk dog","done":true,"createdAt":"<ISO UTC>"}`. Title has no leading or trailing spaces.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"  Walk dog  ","done":true}'
{"id":2,"title":"Walk dog","done":true,"createdAt":"2026-12-30T09:35:38.660Z"}
HTTP 201
```

## TC04 — List returns all, sorted by id · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

**Expected:**

Expected: `HTTP 200`. Array of 2 items in this order: id `1` ("Buy milk", done false), id `2` ("Walk dog", done true).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
[{"id":1,"title":"Buy milk","done":false,"createdAt":"2026-12-30T09:35:38.591Z"},{"id":2,"title":"Walk dog","done":true,"createdAt":"2026-12-30T09:35:38.660Z"}]
HTTP 200
```

## TC05 — Get one by id · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
```

**Expected:**

Expected: `HTTP 200`. Body `{"id":1,"title":"Buy milk","done":false,"createdAt":"<same as TC02>"}`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
{"id":1,"title":"Buy milk","done":false,"createdAt":"2026-12-30T09:35:38.591Z"}
HTTP 200
```

## TC06 — PATCH done only · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"done":true}'
```

**Expected:**

Expected: `HTTP 200`. Body `{"id":1,"title":"Buy milk","done":true,"createdAt":"<same as TC02>"}`. Title did not change.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"done":true}'
{"id":1,"title":"Buy milk","done":true,"createdAt":"2026-12-30T09:35:38.591Z"}
HTTP 200
```

## TC07 — PATCH ignores id, createdAt, unknown fields · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"Buy oat milk","id":99,"createdAt":"2000-01-01T00:00:00.000Z","priority":"high"}'
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/99"
```

**Expected:**

Expected:
- First: `HTTP 200`. Body `{"id":1,"title":"Buy oat milk","done":true,"createdAt":"<same as TC02>"}`. No `priority` key. `createdAt` is not `2000-...`.
- Second: `HTTP 404`, `NOT_FOUND` (no todo was moved to id 99).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"Buy oat milk","id":99,"createdAt":"2000-01-01T00:00:00.000Z","priority":"high"}'
{"id":1,"title":"Buy oat milk","done":true,"createdAt":"2026-12-30T09:35:38.591Z"}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/99"
{"error":{"code":"NOT_FOUND","message":"todo 99 not found"}}
HTTP 404
```

## TC08 — Delete todo · critical

**Status:** PASS

**Command:**

```bash
curl -s -i -X DELETE "$B/todos/2"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/2"
```

**Expected:**

Expected:
- First command: status line `HTTP/1.1 204 No Content`, empty body.
- Second command: `HTTP 404`, `error.code` = `NOT_FOUND`.

**Actual:**

```text
curl -s -i -X DELETE "$B/todos/2"
HTTP/1.1 204 No Content
X-Powered-By: Express
Date: Wed, 30 Dec 2026 09:35:39 GMT
Connection: keep-alive
Keep-Alive: timeout=5

curl -s -w '\nHTTP %{http_code}\n' "$B/todos/2"
{"error":{"code":"NOT_FOUND","message":"todo 2 not found"}}
HTTP 404
```

## TC09 — Delete same id again · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/2"
```

**Expected:**

Expected: `HTTP 404`. Body `{"error":{"code":"NOT_FOUND","message":"..."}}`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/2"
{"error":{"code":"NOT_FOUND","message":"todo 2 not found"}}
HTTP 404
```

## TC10 — Id is not reused after delete · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Third"}'
```

**Expected:**

Expected: `HTTP 201`. `id` = `3` (not 2). `done` = `false`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Third"}'
{"id":3,"title":"Third","done":false,"createdAt":"2026-12-30T09:35:39.282Z"}
HTTP 201
```

## TC11 — Data and nextId survive restart · high

**Status:** PASS

**Command:**

```bash
npm start > /tmp/todo-server.log 2>&1 &
sleep 2
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Fourth"}'
```

**Expected:**

Expected:
- GET: `HTTP 200`. Array with ids `[1, 3]` in that order. id 1 is "Buy oat milk", done true.
- POST: `HTTP 201`, `id` = `4`.

**Actual:**

```text
echo "--- stop server (Prerequisites)"
--- stop server (Prerequisites)
PID=$(netstat -ano | grep ':3000 ' | grep LISTENING | awk '{print $5}' | head -1); [ -n "$PID" ] && taskkill //PID "$PID" //F
SUCCESS: The process with PID 23420 has been terminated.
sleep 1
npm start > /tmp/todo-server.log 2>&1 &
sleep 2
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
[{"id":1,"title":"Buy oat milk","done":true,"createdAt":"2026-12-30T09:35:38.591Z"},{"id":3,"title":"Third","done":false,"createdAt":"2026-12-30T09:35:39.282Z"}]
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Fourth"}'
{"id":4,"title":"Fourth","done":false,"createdAt":"2026-12-30T09:35:43.035Z"}
HTTP 201
```

## TC12 — Whitespace-only title · high

**Status:** INCONCLUSIVE

**Notes:** Requests 1-2 matched (400 VALIDATION_ERROR). Request 3 returned 201 and created id 5 with title "�". The command passes literal non-ASCII bytes (U+3000 U+00A0) in `curl -d`; Git Bash corrupted them, so the server never received ideographic/no-break space. The plan note 7 says these cases use ASCII-only escapes, but the command contains raw UTF-8. Supplementary check (below) shows the app rejects U+3000+U+00A0 correctly when sent from a node-made file.

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"   "}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":" \t\n "}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"　 "}'
```

**Expected:**

Expected: all three `HTTP 400`, `error.code` = `VALIDATION_ERROR`. (The third uses ideographic space and no-break space; JavaScript `trim()` removes both.)

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"   "}'
{"error":{"code":"VALIDATION_ERROR","message":"title must be 1-200 characters"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":" \t\n "}'
{"error":{"code":"VALIDATION_ERROR","message":"title must be 1-200 characters"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"　 "}'
{"id":5,"title":"�","done":false,"createdAt":"2026-12-30T09:35:43.244Z"}
HTTP 201
```

## TC13 — Empty-string title · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":""}'
```

**Expected:**

Expected: `HTTP 400`, `VALIDATION_ERROR`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":""}'
{"error":{"code":"VALIDATION_ERROR","message":"title must be 1-200 characters"}}
HTTP 400
```

## TC14 — Missing title · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{}'
```

**Expected:**

Expected: both `HTTP 400`, `VALIDATION_ERROR`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"done":true}'
{"error":{"code":"VALIDATION_ERROR","message":"title is required"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{}'
{"error":{"code":"VALIDATION_ERROR","message":"title is required"}}
HTTP 400
```

## TC15 — Title 200 vs 201 ASCII chars · high

**Status:** FAIL

**Notes:** Cause: id shift +1. TC12 (3rd request) created an extra todo (id 5) because Git Bash corrupted its input. Behaviour otherwise matched: 200 chars → 201, 201 chars → 400 VALIDATION_ERROR, padded 200 → 201 trimmed. Expected ids 5, 6; got 6, 7.

**Command:**

```bash
T200=$(node -e "process.stdout.write('a'.repeat(200))")
T201=$(node -e "process.stdout.write('a'.repeat(201))")
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"$T200\"}"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"$T201\"}"
# 200 chars after trim, with padding:
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"   $T200   \"}"
```

**Expected:**

Expected:
- 200 chars: `HTTP 201`, `id` = `5`, title is 200 `a`.
- 201 chars: `HTTP 400`, `VALIDATION_ERROR`. No todo created.
- 200 + spaces: `HTTP 201`, `id` = `6`, title is 200 `a` (no spaces).

**Actual:**

```text
T200=$(node -e "process.stdout.write('a'.repeat(200))")
T201=$(node -e "process.stdout.write('a'.repeat(201))")
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"$T200\"}"
{"id":6,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.672Z"}
HTTP 201
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"$T201\"}"
{"error":{"code":"VALIDATION_ERROR","message":"title must be 1-200 characters"}}
HTTP 400
# 200 chars after trim, with padding:
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"   $T200   \"}"
{"id":7,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.812Z"}
HTTP 201
```

## TC16 — Title 200 vs 201 emoji (code points) · high

**Status:** FAIL

**Notes:** Cause: id shift +1. TC12 (3rd request) created an extra todo (id 5) because Git Bash corrupted its input. Behaviour otherwise matched: 200 emoji → 201, exact 200 code points / 400 UTF-16 units; 201 emoji → 400. Expected node output `7 200 400 true`; got `8 200 400 true`.

**Command:**

```bash
node -e "require('fs').writeFileSync('data/qa/emoji200.json', JSON.stringify({title:'\u{1F600}'.repeat(200)}))"
node -e "require('fs').writeFileSync('data/qa/emoji201.json', JSON.stringify({title:'\u{1F600}'.repeat(201)}))"
curl -s -o data/qa/r16a.json -w 'HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/emoji200.json
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/r16a.json','utf8'));console.log(t.id,[...t.title].length,t.title.length,t.title===('\u{1F600}'.repeat(200)))"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/emoji201.json
```

**Expected:**

Expected:
- 200 emoji: `HTTP 201`. The node check prints `7 200 400 true` (id 7, 200 code points, 400 UTF-16 units, exact match).
- 201 emoji: `HTTP 400`, `VALIDATION_ERROR`.

**Actual:**

```text
node -e "require('fs').writeFileSync('data/qa/emoji200.json', JSON.stringify({title:'\u{1F600}'.repeat(200)}))"
node -e "require('fs').writeFileSync('data/qa/emoji201.json', JSON.stringify({title:'\u{1F600}'.repeat(201)}))"
curl -s -o data/qa/r16a.json -w 'HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/emoji200.json
HTTP 201
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/r16a.json','utf8'));console.log(t.id,[...t.title].length,t.title.length,t.title===('\u{1F600}'.repeat(200)))"
8 200 400 true
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/emoji201.json
{"error":{"code":"VALIDATION_ERROR","message":"title must be 1-200 characters"}}
HTTP 400
```

## TC17 — Unicode title round-trip · medium

**Status:** INCONCLUSIVE

**Notes:** Command passes literal UTF-8 (`Café 中文 😀`) in `curl -d`; Git Bash corrupted it — stored title is "Caf� ?? ??". Node check printed `9 false 10` (expected `8 true 9`). Second check fetched /todos/8 (the emoji todo, because of the id shift) and printed `false`. Supplementary check (below) shows the app round-trips this title exactly when sent from a node-made file.

**Command:**

```bash
curl -s -o data/qa/r17.json -w 'HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Café 中文 😀"}'
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/r17.json','utf8'));console.log(t.id,t.title==='Café 中文 \u{1F600}',[...t.title].length)"
curl -s -o data/qa/r17b.json "$B/todos/8"
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/r17b.json','utf8'));console.log(t.title==='Café 中文 \u{1F600}')"
```

**Expected:**

Expected: `HTTP 201`. First node check prints `8 true 9`. Second prints `true` (stored value is the same after GET).

**Actual:**

```text
curl -s -o data/qa/r17.json -w 'HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Café 中文 😀"}'
HTTP 201
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/r17.json','utf8'));console.log(t.id,t.title==='Café 中文 \u{1F600}',[...t.title].length)"
9 false 10
curl -s -o data/qa/r17b.json "$B/todos/8"
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/r17b.json','utf8'));console.log(t.title==='Café 中文 \u{1F600}')"
false
```

## TC18 — Body is null / array / string · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d 'null'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '[{"title":"x"}]'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '"Buy milk"'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":null}'
```

**Expected:**

Expected: all four `HTTP 400`, `VALIDATION_ERROR`. No todo created.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d 'null'
{"error":{"code":"VALIDATION_ERROR","message":"body must be a JSON object"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '[{"title":"x"}]'
{"error":{"code":"VALIDATION_ERROR","message":"body must be a JSON object"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '"Buy milk"'
{"error":{"code":"VALIDATION_ERROR","message":"body must be a JSON object"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":null}'
{"error":{"code":"VALIDATION_ERROR","message":"title must be a string"}}
HTTP 400
```

## TC19 — Wrong types, no coercion · high

**Status:** FAIL

**Notes:** Cause: id shift +1. TC12 (3rd request) created an extra todo (id 5) because Git Bash corrupted its input. Behaviour otherwise matched: all five requests → 400 VALIDATION_ERROR, no todo created. Expected final ids 1,3,4,5,6,7,8; got 1,3,4,5,6,7,8,9.

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":123}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":["a"]}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","done":"true"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","done":1}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","done":null}'
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

**Expected:**

Expected: first five `HTTP 400`, `VALIDATION_ERROR`. The final list still has only ids `1, 3, 4, 5, 6, 7, 8` (no new todo).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":123}'
{"error":{"code":"VALIDATION_ERROR","message":"title must be a string"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":["a"]}'
{"error":{"code":"VALIDATION_ERROR","message":"title must be a string"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","done":"true"}'
{"error":{"code":"VALIDATION_ERROR","message":"done must be a boolean"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","done":1}'
{"error":{"code":"VALIDATION_ERROR","message":"done must be a boolean"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","done":null}'
{"error":{"code":"VALIDATION_ERROR","message":"done must be a boolean"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
[{"id":1,"title":"Buy oat milk","done":true,"createdAt":"2026-12-30T09:35:38.591Z"},{"id":3,"title":"Third","done":false,"createdAt":"2026-12-30T09:35:39.282Z"},{"id":4,"title":"Fourth","done":false,"createdAt":"2026-12-30T09:35:43.035Z"},{"id":5,"title":"�","done":false,"createdAt":"2026-12-30T09:35:43.244Z"},{"id":6,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.672Z"},{"id":7,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.812Z"},{"id":8,"title":"😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀","done":false,"createdAt":"2026-12-30T09:35:44.056Z"},{"id":9,"title":"Caf� ?? ??","done":false,"createdAt":"2026-12-30T09:35:44.319Z"}]
HTTP 200
```

## TC20 — Malformed JSON · high

**Status:** PASS

**Command:**

```bash
curl -s -i -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{'title':'x'}"
```

**Expected:**

Expected: both `HTTP 400`, `error.code` = `INVALID_JSON`. Response `Content-Type` is `application/json` (not Express's HTML error page). No stack trace in the body.

**Actual:**

```text
curl -s -i -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Content-Type: application/json; charset=utf-8
Content-Length: 76
ETag: W/"4c-sK7SF7kPVM47i59km/Gn/Xj5wno"
Date: Wed, 30 Dec 2026 09:35:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":{"code":"INVALID_JSON","message":"request body is not valid JSON"}}curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{'title':'x'}"
{"error":{"code":"INVALID_JSON","message":"request body is not valid JSON"}}
HTTP 400
```

## TC21 — Wrong Content-Type on POST · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: text/plain' -d '{"title":"x"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -d '{"title":"x"}'
```

**Expected:**

Expected: both `HTTP 400`, `VALIDATION_ERROR` (body not parsed, so title is missing — spec edge case 7). The second sends curl's default `application/x-www-form-urlencoded`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: text/plain' -d '{"title":"x"}'
{"error":{"code":"VALIDATION_ERROR","message":"title is required"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -d '{"title":"x"}'
{"error":{"code":"VALIDATION_ERROR","message":"title is required"}}
HTTP 400
```

## TC22 — Empty PATCH / only unknown fields · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":"high","id":5}'
```

**Expected:**

Expected: both `HTTP 400`, `VALIDATION_ERROR`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{}'
{"error":{"code":"VALIDATION_ERROR","message":"body must include title or done"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":"high","id":5}'
{"error":{"code":"VALIDATION_ERROR","message":"body must include title or done"}}
HTTP 400
```

## TC23 — Invalid PATCH does not change data · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"   "}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"done":"yes"}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"New","done":null}'
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
```

**Expected:**

Expected: first three `HTTP 400`, `VALIDATION_ERROR`. Final GET: `HTTP 200`, `{"id":1,"title":"Buy oat milk","done":true,...}` — the third request did **not** apply `title:"New"` (no partial write on a failed request).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"   "}'
{"error":{"code":"VALIDATION_ERROR","message":"title must be 1-200 characters"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"done":"yes"}'
{"error":{"code":"VALIDATION_ERROR","message":"done must be a boolean"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"New","done":null}'
{"error":{"code":"VALIDATION_ERROR","message":"done must be a boolean"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
{"id":1,"title":"Buy oat milk","done":true,"createdAt":"2026-12-30T09:35:38.591Z"}
HTTP 200
```

## TC24 — Malformed ids → INVALID_ID · high

**Status:** INCONCLUSIVE

**Notes:** 7 of 8 loop ids + PATCH abc + DELETE 0 → 400 INVALID_ID as expected. For id `-1`, the command `node -e "..." "-1"` failed: node treated -1 as an option ("bad option: -1"), so curl requested `/todos/` and got the list (HTTP 200). The app was not tested with -1. Test-command defect (suggest `node -e "..." -- "$id"`).

**Command:**

```bash
for id in abc 0 -1 1.5 01 1e3 0x1 ' 1'; do
  printf '%-6s ' "$id"; curl -s -w ' HTTP %{http_code}\n' "$B/todos/$(node -e "process.stdout.write(encodeURIComponent(process.argv[1]))" "$id")"
done
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/abc" -H 'Content-Type: application/json' -d '{"done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/0"
```

**Expected:**

Expected: every line `HTTP 400` with `error.code` = `INVALID_ID`.

**Actual:**

```text
for id in abc 0 -1 1.5 01 1e3 0x1 ' 1'; do
  printf '%-6s ' "$id"; curl -s -w ' HTTP %{http_code}\n' "$B/todos/$(node -e "process.stdout.write(encodeURIComponent(process.argv[1]))" "$id")"
done
abc    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
0      {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
-1     C:\Program Files\nodejs\node.exe: bad option: -1
[{"id":1,"title":"Buy oat milk","done":true,"createdAt":"2026-12-30T09:35:38.591Z"},{"id":3,"title":"Third","done":false,"createdAt":"2026-12-30T09:35:39.282Z"},{"id":4,"title":"Fourth","done":false,"createdAt":"2026-12-30T09:35:43.035Z"},{"id":5,"title":"�","done":false,"createdAt":"2026-12-30T09:35:43.244Z"},{"id":6,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.672Z"},{"id":7,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.812Z"},{"id":8,"title":"😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀","done":false,"createdAt":"2026-12-30T09:35:44.056Z"},{"id":9,"title":"Caf� ?? ??","done":false,"createdAt":"2026-12-30T09:35:44.319Z"}] HTTP 200
1.5    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
01     {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
1e3    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
0x1    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
 1     {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/abc" -H 'Content-Type: application/json' -d '{"done":true}'
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/0"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
```

## TC25 — Missing ids → 404 · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/999"
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{"done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/999"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/99999999999999999999"
```

**Expected:**

Expected: all `HTTP 404`, `NOT_FOUND`. The second one proves the check order (404 before body rules, spec section 4). The last one must be 404 and must not return a 500 or a different todo.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/999"
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{}'
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{"done":true}'
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/999"
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/99999999999999999999"
{"error":{"code":"NOT_FOUND","message":"todo 100000000000000000000 not found"}}
HTTP 404
```

## TC26 — Check order on /todos/:id · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/abc" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":'
```

**Expected:**

Expected:
- `abc` + bad JSON → `HTTP 400 INVALID_ID`.
- `999` + bad JSON → `HTTP 404 NOT_FOUND`.
- `1` + bad JSON → `HTTP 400 INVALID_JSON`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/abc" -H 'Content-Type: application/json' -d '{"title":'
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{"title":'
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":'
{"error":{"code":"INVALID_JSON","message":"request body is not valid JSON"}}
HTTP 400
```

## TC27 — Unknown route and PUT · medium

**Status:** PASS

**Notes:** The plan asks to check GET /todos/1 after the PUT but gives no command for it. Evidence: TC28 final list shows id 1 = "Buy oat milk".

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/foo"
curl -s -w '\nHTTP %{http_code}\n' -X PUT "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"x","done":false}'
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos"
```

**Expected:**

Expected: all `HTTP 404`, `NOT_FOUND`, JSON error shape. After the PUT, `GET /todos/1` still returns "Buy oat milk".

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/foo"
{"error":{"code":"NOT_FOUND","message":"Route GET /foo not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X PUT "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"x","done":false}'
{"error":{"code":"NOT_FOUND","message":"Route PUT /todos/1 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos"
{"error":{"code":"NOT_FOUND","message":"Route DELETE /todos not found"}}
HTTP 404
```

## TC28 — Injection / path traversal in :id · critical

**Status:** FAIL

**Notes:** Cause: id shift +1. TC12 (3rd request) created an extra todo (id 5) because Git Bash corrupted its input. Behaviour otherwise matched: all six requests → 400 INVALID_ID, no file content or stack trace, DELETE removed nothing (list identical to TC19 end). Expected final ids 1,3,4,5,6,7,8; got 1,3,4,5,6,7,8,9.

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1%20OR%201=1"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1;DROP%20TABLE%20todos"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/..%2F..%2Fpackage.json"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/%2e%2e%2fdata%2ftodos.json"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1%00"
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/1%20OR%201=1"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

**Expected:**

Expected:
- First six: `HTTP 400`, `INVALID_ID`. No file content (no `"name":"todo-api"`, no `nextId`) in any body. No stack trace.
- Final list: unchanged (ids `1, 3, 4, 5, 6, 7, 8`). The DELETE removed nothing.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1%20OR%201=1"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1;DROP%20TABLE%20todos"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/..%2F..%2Fpackage.json"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/%2e%2e%2fdata%2ftodos.json"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1%00"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/1%20OR%201=1"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
[{"id":1,"title":"Buy oat milk","done":true,"createdAt":"2026-12-30T09:35:38.591Z"},{"id":3,"title":"Third","done":false,"createdAt":"2026-12-30T09:35:39.282Z"},{"id":4,"title":"Fourth","done":false,"createdAt":"2026-12-30T09:35:43.035Z"},{"id":5,"title":"�","done":false,"createdAt":"2026-12-30T09:35:43.244Z"},{"id":6,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.672Z"},{"id":7,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.812Z"},{"id":8,"title":"😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀","done":false,"createdAt":"2026-12-30T09:35:44.056Z"},{"id":9,"title":"Caf� ?? ??","done":false,"createdAt":"2026-12-30T09:35:44.319Z"}]
HTTP 200
```

## TC29 — Prototype pollution in body · high

**Status:** FAIL

**Notes:** Cause: id shift +1. TC12 (3rd request) created an extra todo (id 5) because Git Bash corrupted its input. Behaviour otherwise matched: first POST → 201, done false, only 4 keys; PATCH → 400 VALIDATION_ERROR, todo 1 still "Buy oat milk" (see TC31 list); third POST → 201, done false, no isAdmin; server up (TC30/TC31 respond). Expected ids 9, 10; got 10, 11.

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"proto","__proto__":{"done":true,"isAdmin":true}}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"constructor":{"prototype":{"isAdmin":true}},"__proto__":{"title":"hacked"}}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"after"}'
```

**Expected:**

Expected:
- First: `HTTP 201`, `id` = `9`, `done` = `false`, keys are only `id,title,done,createdAt` (no `isAdmin`).
- Second: `HTTP 400`, `VALIDATION_ERROR` (no `title` or `done` own field). Todo 1 title is still "Buy oat milk".
- Third: `HTTP 201`, `id` = `10`, `done` = `false`, no `isAdmin` key (global prototype not polluted).
- Server is still running: `curl -s "$B/todos"` returns `HTTP 200`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"proto","__proto__":{"done":true,"isAdmin":true}}'
{"id":10,"title":"proto","done":false,"createdAt":"2026-12-30T09:35:48.328Z"}
HTTP 201
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"constructor":{"prototype":{"isAdmin":true}},"__proto__":{"title":"hacked"}}'
{"error":{"code":"VALIDATION_ERROR","message":"body must include title or done"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"after"}'
{"id":11,"title":"after","done":false,"createdAt":"2026-12-30T09:35:48.441Z"}
HTTP 201
```

## TC30 — Stored HTML/script payload · medium

**Status:** FAIL

**Notes:** Cause: id shift +1. TC12 (3rd request) created an extra todo (id 5) because Git Bash corrupted its input. Behaviour otherwise matched: POST → 201, title stored exactly, Content-Type application/json. Expected id 11; got 12. The GET /todos/11 therefore returned todo "after", not the script payload (expected title `<script>alert(1)</script>`). Content-Type on GET is application/json; charset=utf-8.

**Command:**

```bash
curl -s -i -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"<script>alert(1)</script>"}'
curl -s -i "$B/todos/11"
```

**Expected:**

Expected:
- POST: `HTTP 201`, `id` = `11`, title stored exactly as sent (JSON API does not need to escape).
- GET: `HTTP 200`. Header `Content-Type: application/json; charset=utf-8` (not `text/html`). Body title is exactly `<script>alert(1)</script>`.

**Actual:**

```text
curl -s -i -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"<script>alert(1)</script>"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Content-Type: application/json; charset=utf-8
Content-Length: 97
ETag: W/"61-UcxdF6SFlk/wKzt+OaL4RBZP+eE"
Date: Wed, 30 Dec 2026 09:35:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":12,"title":"<script>alert(1)</script>","done":false,"createdAt":"2026-12-30T09:35:48.502Z"}curl -s -i "$B/todos/11"
HTTP/1.1 200 OK
X-Powered-By: Express
Content-Type: application/json; charset=utf-8
Content-Length: 77
ETag: W/"4d-H2qSZgtDXP8VFWcNE1bN1D6TTok"
Date: Wed, 30 Dec 2026 09:35:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":11,"title":"after","done":false,"createdAt":"2026-12-30T09:35:48.441Z"}
```

## TC31 — Oversized body · low

**Status:** PASS

**Notes:** Spec gap (per plan): 413 with code VALIDATION_ERROR, JSON error shape, no HTML — accepted as 4xx in error shape.

**Command:**

```bash
node -e "require('fs').writeFileSync('data/qa/big.json', JSON.stringify({title:'a', pad:'x'.repeat(200000)}))"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' --data-binary @data/qa/big.json
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

**Expected:**

Expected:
- POST: `HTTP 413`. Body is the JSON error shape `{"error":{"code":"...","message":"..."}}` (current code returns code `VALIDATION_ERROR`). No HTML, no stack trace. No todo created.
- GET: `HTTP 200` — server is still up.

**Actual:**

```text
node -e "require('fs').writeFileSync('data/qa/big.json', JSON.stringify({title:'a', pad:'x'.repeat(200000)}))"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' --data-binary @data/qa/big.json
{"error":{"code":"VALIDATION_ERROR","message":"request entity too large"}}
HTTP 413
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
[{"id":1,"title":"Buy oat milk","done":true,"createdAt":"2026-12-30T09:35:38.591Z"},{"id":3,"title":"Third","done":false,"createdAt":"2026-12-30T09:35:39.282Z"},{"id":4,"title":"Fourth","done":false,"createdAt":"2026-12-30T09:35:43.035Z"},{"id":5,"title":"�","done":false,"createdAt":"2026-12-30T09:35:43.244Z"},{"id":6,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.672Z"},{"id":7,"title":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","done":false,"createdAt":"2026-12-30T09:35:43.812Z"},{"id":8,"title":"😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀","done":false,"createdAt":"2026-12-30T09:35:44.056Z"},{"id":9,"title":"Caf� ?? ??","done":false,"createdAt":"2026-12-30T09:35:44.319Z"},{"id":10,"title":"proto","done":false,"createdAt":"2026-12-30T09:35:48.328Z"},{"id":11,"title":"after","done":false,"createdAt":"2026-12-30T09:35:48.441Z"},{"id":12,"title":"<script>alert(1)</script>","done":false,"createdAt":"2026-12-30T09:35:48.502Z"}]
HTTP 200
```

## TC32 — Corrupt data file at startup · medium

**Status:** PASS

**Notes:** First TC32 attempt was invalid because of a runner error on my side (my wrapper broke the stop command, so the old server stayed on port 3000). I stopped the server with the plan's exact command and reran TC32. Rerun output is below; first-attempt output is in the appendix.

**Command:**

```bash
printf '{bad json' > data/todos.json
npm start; echo "exit=$?"
cat data/todos.json
```

**Expected:**

Expected:
- The server prints a clear error naming the data file and does not listen on 3000.
- `exit=` is not `0`.
- `cat` still prints `{bad json` (the file was not overwritten).

Cleanup: `rm -f data/todos.json` (reset).

**Actual:**

```text
echo "--- stop server (Prerequisites)"
--- stop server (Prerequisites)
PID=$(netstat -ano | grep ':3000 ' | grep LISTENING | awk '{print $5}' | head -1); [ -n "$PID" ] && taskkill //PID "$PID" //F
SUCCESS: The process with PID 32092 has been terminated.
sleep 1
netstat -ano | grep ':3000 ' | grep LISTENING || echo "port 3000 free"
port 3000 free
printf '{bad json' > data/todos.json
npm start; echo "exit=$?"

> todo-api@1.0.0 start
> node src/server.js

Failed to start: Data file F:\Solo_development\data\todos.json is not valid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2)
exit=1
cat data/todos.json
{bad jsonecho "--- port check after"
--- port check after
netstat -ano | grep ":3000 " | grep LISTENING || echo "port 3000 free"
port 3000 free
```

---

## Supplementary check (not part of test-plan.md)

Run after TC32 on a fresh store, to see whether TC12/TC17 mismatches are app bugs. Inputs made by node and sent with `--data-binary` (same method as TC16). Store reset afterwards.

Result: app rejects title U+3000+U+00A0 with 400 VALIDATION_ERROR, and round-trips `Café 中文 😀` exactly (`1 true 9`, then `true`).

```text
cd /f/Solo_development
export B=http://localhost:3000
rm -f data/todos.json
npm start > /tmp/todo-server.log 2>&1 &
sleep 2
node -e "require('fs').writeFileSync('data/qa/ws.json', JSON.stringify({title:'　 '}))"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/ws.json
{"error":{"code":"VALIDATION_ERROR","message":"title must be 1-200 characters"}}
HTTP 400
node -e "require('fs').writeFileSync('data/qa/uni.json', JSON.stringify({title:'Café 中文 \u{1F600}'}))"
curl -s -o data/qa/ru.json -w 'HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/uni.json
HTTP 201
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/ru.json','utf8'));console.log(t.id,t.title==='Café 中文 \u{1F600}',[...t.title].length)"
1 true 9
curl -s -o data/qa/ru2.json "$B/todos/1"
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/ru2.json','utf8'));console.log(t.title==='Café 中文 \u{1F600}')"
true
PID=$(netstat -ano | grep ':3000 ' | grep LISTENING | awk '{print $5}' | head -1); [ -n "$PID" ] && taskkill //PID "$PID" //F
SUCCESS: The process with PID 27396 has been terminated.
rm -f data/todos.json
```

## Appendix — TC32 first attempt (invalid, runner error)

```text
PID=$(netstat -ano | grep ":3000 " | grep LISTENING | awk "{print }" | head -1); [ -n "$PID" ] && taskkill //PID "$PID" //F
ERROR: The process "  TCP    0.0.0.0:3000           0.0.0.0:0              LISTENING       32092" not found.
sleep 1
printf '{bad json' > data/todos.json
npm start; echo "exit=$?"

> todo-api@1.0.0 start
> node src/server.js

Failed to start: Data file F:\Solo_development\data\todos.json is not valid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2)
exit=1
cat data/todos.json
{bad json
(port 3000 still LISTENING on PID 32092 — the old server — after this attempt)
```
