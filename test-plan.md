# Test Plan: todo-api

- Feature branch: `feature/todo-api`
- Spec: `docs/spec-todo-api.md` (at commit `7d8a874`)
- Author: QA Engineer
- Runner: Test Execution Engineer
- Shell: Git Bash on Windows. All commands are bash.

## Prerequisites

| Item | Command / value |
|---|---|
| Node | Node 18+ to run the server (this machine has Node 24). Check: `node -v` |
| Get code | `cd /f/Solo_development && git fetch origin && git checkout feature/todo-api && git pull` |
| Install | `npm install` |
| Start | `npm start > /tmp/todo-server.log 2>&1 &` (listens on port 3000) |
| Base URL | `export B=http://localhost:3000` |
| Scratch folder | `mkdir -p data/qa` (`data/` is in `.gitignore`, so nothing here gets committed) |

### Stop the server

Do not kill all `node.exe` processes. Other tools on this machine use Node. Kill only the process on port 3000:

```bash
PID=$(netstat -ano | grep ':3000 ' | grep LISTENING | awk '{print $5}' | head -1); [ -n "$PID" ] && taskkill //PID "$PID" //F
```

### Reset (empty store)

Spec section 3: stop the server, delete the data file, start again. The next todo created gets `id: 1`.

```bash
# stop (see above), then:
rm -f data/todos.json
npm start > /tmp/todo-server.log 2>&1 &
sleep 2
curl -s "$B/todos"    # must print []
```

### How to run the plan

1. Do **one reset** before TC01.
2. Run the cases **in order, TC01 → TC32**. Later cases depend on the ids created by earlier cases. The expected ids below assume this order.
3. Each curl prints the body, then a line `HTTP <status>`.
4. Tests check the `status` and `error.code`. Do not fail a case only because the `error.message` text is different (spec section 5).
5. Every error body must have this shape: `{"error":{"code":"...","message":"..."}}`.
6. `createdAt` must be ISO 8601 UTC, e.g. `2026-12-30T09:30:00.000Z` (regex `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$`).
7. Emoji: Git Bash corrupts non-ASCII bytes in `curl -d`. The Unicode cases (TC12, TC16, TC17) build the body with `node` from code points (`String.fromCodePoint`) and send it with `--data-binary @file`. No command contains a non-ASCII byte.

Shared curl flags used below: `-s -w '\nHTTP %{http_code}\n'`.

## Summary

| ID | Title | Type | Priority |
|---|---|---|---|
| TC01 | List on empty store | Happy | critical |
| TC02 | Create todo with title only | Happy | critical |
| TC03 | Create with trimmed title and done=true | Happy | high |
| TC04 | List returns all, sorted by id | Happy | critical |
| TC05 | Get one by id | Happy | critical |
| TC06 | PATCH done only | Happy | critical |
| TC07 | PATCH ignores id, createdAt, unknown fields | Edge | high |
| TC08 | Delete todo | Happy | critical |
| TC09 | Delete same id again | Error | high |
| TC10 | Id is not reused after delete | Edge | high |
| TC11 | Data and nextId survive restart | Edge | high |
| TC12 | Whitespace-only title | Edge | high |
| TC13 | Empty-string title | Edge | medium |
| TC14 | Missing title | Error | high |
| TC15 | Title 200 vs 201 ASCII chars | Edge (max length) | high |
| TC16 | Title 200 vs 201 emoji (code points) | Edge (unicode/max) | high |
| TC17 | Unicode title (accented e, CJK, emoji) round-trip | Edge (unicode) | medium |
| TC18 | Body is null / array / string | Edge (null) | medium |
| TC19 | Wrong types, no coercion | Error | high |
| TC20 | Malformed JSON | Error | high |
| TC21 | Wrong Content-Type on POST | Error | medium |
| TC22 | Empty PATCH / only unknown fields | Edge | medium |
| TC23 | Invalid PATCH does not change data | Error | high |
| TC24 | Malformed ids → INVALID_ID | Error | high |
| TC25 | Missing ids → 404 on GET/PATCH/DELETE | Error | high |
| TC26 | Check order on /todos/:id | Error | medium |
| TC27 | Unknown route and PUT | Error | medium |
| TC28 | Injection / path traversal in :id | Security | critical |
| TC29 | Prototype pollution in body | Security | high |
| TC30 | Stored HTML/script payload | Security | medium |
| TC31 | Oversized body | Security | low |
| TC32 | Corrupt data file at startup | Edge | medium |

**32 cases · 7 critical · 15 high · 9 medium · 1 low.**

Auth: the spec lists authentication as a non-goal (section 7). There are no auth cases.

---

## Happy path

### TC01 — List on empty store · critical

Precondition: reset done.

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

Expected: `HTTP 200`, body `[]`. File `data/todos.json` exists and contains `{"nextId":1,"todos":[]}` (formatting may differ): `cat data/todos.json`.

### TC02 — Create todo with title only · critical

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Buy milk"}'
```

Expected: `HTTP 201`. Body:
`{"id":1,"title":"Buy milk","done":false,"createdAt":"<ISO UTC>"}`
- Exactly these 4 keys.
- `createdAt` matches the ISO regex in "How to run". **Write down this `createdAt` value** — TC07 checks it.

### TC03 — Create with trimmed title and done=true · high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"  Walk dog  ","done":true}'
```

Expected: `HTTP 201`. Body `{"id":2,"title":"Walk dog","done":true,"createdAt":"<ISO UTC>"}`. Title has no leading or trailing spaces.

### TC04 — List returns all, sorted by id · critical

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

Expected: `HTTP 200`. Array of 2 items in this order: id `1` ("Buy milk", done false), id `2` ("Walk dog", done true).

### TC05 — Get one by id · critical

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
```

Expected: `HTTP 200`. Body `{"id":1,"title":"Buy milk","done":false,"createdAt":"<same as TC02>"}`.

### TC06 — PATCH done only · critical

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"done":true}'
```

Expected: `HTTP 200`. Body `{"id":1,"title":"Buy milk","done":true,"createdAt":"<same as TC02>"}`. Title did not change.

### TC08 — Delete todo · critical

(Run TC07 first — see Edge cases.)

```bash
curl -s -i -X DELETE "$B/todos/2"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/2"
```

Expected:
- First command: status line `HTTP/1.1 204 No Content`, empty body.
- Second command: `HTTP 404`, `error.code` = `NOT_FOUND`.

---

## Edge cases

### TC07 — PATCH ignores id, createdAt, unknown fields · high

Run after TC06, before TC08.

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"Buy oat milk","id":99,"createdAt":"2000-01-01T00:00:00.000Z","priority":"high"}'
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/99"
```

Expected:
- First: `HTTP 200`. Body `{"id":1,"title":"Buy oat milk","done":true,"createdAt":"<same as TC02>"}`. No `priority` key. `createdAt` is not `2000-...`.
- Second: `HTTP 404`, `NOT_FOUND` (no todo was moved to id 99).

### TC09 — Delete same id again · high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/2"
```

Expected: `HTTP 404`. Body `{"error":{"code":"NOT_FOUND","message":"..."}}`.

### TC10 — Id is not reused after delete · high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Third"}'
```

Expected: `HTTP 201`. `id` = `3` (not 2). `done` = `false`.

### TC11 — Data and nextId survive restart · high

Stop the server (see Prerequisites). **Do not delete the data file.** Then:

```bash
npm start > /tmp/todo-server.log 2>&1 &
sleep 2
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Fourth"}'
```

Expected:
- GET: `HTTP 200`. Array with ids `[1, 3]` in that order. id 1 is "Buy oat milk", done true.
- POST: `HTTP 201`, `id` = `4`.

### TC12 — Whitespace-only title · high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"   "}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":" \t\n "}'
node -e "require('fs').writeFileSync('data/qa/ws.json', JSON.stringify({title:String.fromCodePoint(0x3000,0xA0)}))"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/ws.json
```

Expected: all three `HTTP 400`, `error.code` = `VALIDATION_ERROR`. (The third sends U+3000 ideographic space + U+00A0 no-break space from a node-made file; JavaScript `trim()` removes both. No todo is created.)

### TC13 — Empty-string title · medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":""}'
```

Expected: `HTTP 400`, `VALIDATION_ERROR`.

### TC15 — Title 200 vs 201 ASCII chars · high

```bash
T200=$(node -e "process.stdout.write('a'.repeat(200))")
T201=$(node -e "process.stdout.write('a'.repeat(201))")
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"$T200\"}"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"$T201\"}"
# 200 chars after trim, with padding:
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"   $T200   \"}"
```

Expected:
- 200 chars: `HTTP 201`, `id` = `5`, title is 200 `a`.
- 201 chars: `HTTP 400`, `VALIDATION_ERROR`. No todo created.
- 200 + spaces: `HTTP 201`, `id` = `6`, title is 200 `a` (no spaces).

### TC16 — Title 200 vs 201 emoji (code points) · high

The files are made by `node` with an ASCII-only command, so Git Bash cannot corrupt them.

```bash
node -e "require('fs').writeFileSync('data/qa/emoji200.json', JSON.stringify({title:String.fromCodePoint(0x1F600).repeat(200)}))"
node -e "require('fs').writeFileSync('data/qa/emoji201.json', JSON.stringify({title:String.fromCodePoint(0x1F600).repeat(201)}))"
curl -s -o data/qa/r16a.json -w 'HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/emoji200.json
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/r16a.json','utf8'));console.log(t.id,[...t.title].length,t.title.length,t.title===String.fromCodePoint(0x1F600).repeat(200))"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/emoji201.json
```

Expected:
- 200 emoji: `HTTP 201`. The node check prints `7 200 400 true` (id 7, 200 code points, 400 UTF-16 units, exact match).
- 201 emoji: `HTTP 400`, `VALIDATION_ERROR`.

### TC17 — Unicode title round-trip · medium

Title is `Caf<U+00E9> <U+4E2D><U+6587> <U+1F600>` (accented e, two CJK chars, emoji). It is built by `node` from code points and sent from a file. All commands are ASCII-only.

```bash
node -e "require('fs').writeFileSync('data/qa/u17.json', JSON.stringify({title:('Caf'+String.fromCodePoint(0xE9)+' '+String.fromCodePoint(0x4E2D,0x6587)+' '+String.fromCodePoint(0x1F600))}))"
curl -s -o data/qa/r17.json -w 'HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json; charset=utf-8' --data-binary @data/qa/u17.json
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/r17.json','utf8'));console.log(t.id,t.title===('Caf'+String.fromCodePoint(0xE9)+' '+String.fromCodePoint(0x4E2D,0x6587)+' '+String.fromCodePoint(0x1F600)),[...t.title].length)"
curl -s -o data/qa/r17b.json "$B/todos/8"
node -e "const t=JSON.parse(require('fs').readFileSync('data/qa/r17b.json','utf8'));console.log(t.title===('Caf'+String.fromCodePoint(0xE9)+' '+String.fromCodePoint(0x4E2D,0x6587)+' '+String.fromCodePoint(0x1F600)))"
```

Expected: `HTTP 201`. First node check prints `8 true 9`. Second prints `true` (stored value is the same after GET).

### TC18 — Body is null / array / string · medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d 'null'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '[{"title":"x"}]'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '"Buy milk"'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":null}'
```

Expected: all four `HTTP 400`, `VALIDATION_ERROR`. No todo created.

### TC22 — Empty PATCH / only unknown fields · medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":"high","id":5}'
```

Expected: both `HTTP 400`, `VALIDATION_ERROR`.

### TC32 — Corrupt data file at startup · medium

Run last. Stop the server first.

```bash
printf '{bad json' > data/todos.json
npm start; echo "exit=$?"
cat data/todos.json
```

Expected:
- The server prints a clear error naming the data file and does not listen on 3000.
- `exit=` is not `0`.
- `cat` still prints `{bad json` (the file was not overwritten).

Cleanup: `rm -f data/todos.json` (reset).

---

## Error paths

### TC14 — Missing title · high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{}'
```

Expected: both `HTTP 400`, `VALIDATION_ERROR`.

### TC19 — Wrong types, no coercion · high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":123}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":["a"]}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","done":"true"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","done":1}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","done":null}'
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

Expected: first five `HTTP 400`, `VALIDATION_ERROR`. The final list still has only ids `1, 3, 4, 5, 6, 7, 8` (no new todo).

### TC20 — Malformed JSON · high

```bash
curl -s -i -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{'title':'x'}"
```

Expected: both `HTTP 400`, `error.code` = `INVALID_JSON`. Response `Content-Type` is `application/json` (not Express's HTML error page). No stack trace in the body.

### TC21 — Wrong Content-Type on POST · medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: text/plain' -d '{"title":"x"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -d '{"title":"x"}'
```

Expected: both `HTTP 400`, `VALIDATION_ERROR` (body not parsed, so title is missing — spec edge case 7). The second sends curl's default `application/x-www-form-urlencoded`.

### TC23 — Invalid PATCH does not change data · high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"   "}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"done":"yes"}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"New","done":null}'
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
```

Expected: first three `HTTP 400`, `VALIDATION_ERROR`. Final GET: `HTTP 200`, `{"id":1,"title":"Buy oat milk","done":true,...}` — the third request did **not** apply `title:"New"` (no partial write on a failed request).

### TC24 — Malformed ids → INVALID_ID · high

```bash
for id in abc 0 -1 1.5 01 1e3 0x1 %201; do
  printf '%-6s ' "$id"; curl -s -w ' HTTP %{http_code}\n' "$B/todos/$id"
done
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/abc" -H 'Content-Type: application/json' -d '{"done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/0"
```

Expected: every line `HTTP 400` with `error.code` = `INVALID_ID`. (`%201` is a leading space + `1`.) No line may return the todo list.

### TC25 — Missing ids → 404 · high

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/999"
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{"done":true}'
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/999"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/99999999999999999999"
```

Expected: all `HTTP 404`, `NOT_FOUND`. The second one proves the check order (404 before body rules, spec section 4). The last one must be 404 and must not return a 500 or a different todo.

### TC26 — Check order on /todos/:id · medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/abc" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":'
```

Expected:
- `abc` + bad JSON → `HTTP 400 INVALID_ID`.
- `999` + bad JSON → `HTTP 404 NOT_FOUND`.
- `1` + bad JSON → `HTTP 400 INVALID_JSON`.

### TC27 — Unknown route and PUT · medium

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/foo"
curl -s -w '\nHTTP %{http_code}\n' -X PUT "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"x","done":false}'
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos"
```

Expected: all `HTTP 404`, `NOT_FOUND`, JSON error shape. After the PUT, `GET /todos/1` still returns "Buy oat milk".

---

## Security

### TC28 — Injection / path traversal in :id · critical

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1%20OR%201=1"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1;DROP%20TABLE%20todos"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/..%2F..%2Fpackage.json"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/%2e%2e%2fdata%2ftodos.json"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1%00"
curl -s -w '\nHTTP %{http_code}\n' -X DELETE "$B/todos/1%20OR%201=1"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

Expected:
- First six: `HTTP 400`, `INVALID_ID`. No file content (no `"name":"todo-api"`, no `nextId`) in any body. No stack trace.
- Final list: unchanged (ids `1, 3, 4, 5, 6, 7, 8`). The DELETE removed nothing.

### TC29 — Prototype pollution in body · high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"proto","__proto__":{"done":true,"isAdmin":true}}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"constructor":{"prototype":{"isAdmin":true}},"__proto__":{"title":"hacked"}}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"after"}'
```

Expected:
- First: `HTTP 201`, `id` = `9`, `done` = `false`, keys are only `id,title,done,createdAt` (no `isAdmin`).
- Second: `HTTP 400`, `VALIDATION_ERROR` (no `title` or `done` own field). Todo 1 title is still "Buy oat milk".
- Third: `HTTP 201`, `id` = `10`, `done` = `false`, no `isAdmin` key (global prototype not polluted).
- Server is still running: `curl -s "$B/todos"` returns `HTTP 200`.

### TC30 — Stored HTML/script payload · medium

```bash
curl -s -i -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"<script>alert(1)</script>"}'
curl -s -i "$B/todos/11"
```

Expected:
- POST: `HTTP 201`, `id` = `11`, title stored exactly as sent (JSON API does not need to escape).
- GET: `HTTP 200`. Header `Content-Type: application/json; charset=utf-8` (not `text/html`). Body title is exactly `<script>alert(1)</script>`.

### TC31 — Oversized body · low

Express's JSON parser limit is 100 KB. The spec does not name this case (see "Spec gaps").

```bash
node -e "require('fs').writeFileSync('data/qa/big.json', JSON.stringify({title:'a', pad:'x'.repeat(200000)}))"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' --data-binary @data/qa/big.json
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
```

Expected:
- POST: `HTTP 413`. Body is the JSON error shape `{"error":{"code":"...","message":"..."}}` (current code returns code `VALIDATION_ERROR`). No HTML, no stack trace. No todo created.
- GET: `HTTP 200` — server is still up.

---

## Spec gaps (for Architect, not failures)

- TC31: status and `code` for a body over 100 KB are not in the spec. The code returns `413` with code `VALIDATION_ERROR`. Report the observed result; do not mark it failed if it is a 4xx in the error shape.

## Expected final state (before TC32)

Ids `1, 3, 4, 5, 6, 7, 8, 9, 10, 11`. If the ids are shifted, a failed case earlier created or skipped a todo — note which one in the report.
