# Test Plan: Todo List REST API

Spec: `docs/spec-todo-api.md` (commit `03d87b6`) · Branch: `todo-api-fresh` · Code tested: `494d925`
Author: QA Engineer_bot · Executor: Test Execution Engineer_bot (Git Bash on Windows)

## 1. Install, start, base URL

| Item | Value |
|---|---|
| Install | `cd /f/Solo_development && git checkout todo-api-fresh && git pull && npm install` |
| Clean store | `rm -f data/qa-todos.json` |
| Start | `DATA_FILE=data/qa-todos.json npm start` (own terminal, from repo root) |
| Base URL | `http://localhost:3000` |
| Stop | `Ctrl+C` in the server terminal |

Why `data/qa-todos.json`: a relative path resolves the same in Git Bash and in Node. `/tmp/...` does not (Node on Windows reads it as `C:\tmp`). `data/` is git-ignored.

## 2. Session variables (paste once in the test terminal, from repo root)

```bash
cd /f/Solo_development
B=http://localhost:3000
J='Content-Type: application/json'
NOID=00000000-0000-4000-8000-000000000000
mkdir -p data
node -e 'require("fs").writeFileSync("data/t200.json", JSON.stringify({title:"a".repeat(200)}))'
node -e 'require("fs").writeFileSync("data/t201.json", JSON.stringify({title:"a".repeat(201)}))'
node -e 'require("fs").writeFileSync("data/t200pad.json", JSON.stringify({title:"  "+"a".repeat(200)+"  "}))'
node -e 'require("fs").writeFileSync("data/tbig.json", JSON.stringify({title:"a".repeat(200000)}))'
node -e 'require("fs").writeFileSync("data/t200emoji.json", JSON.stringify({title:"\u{1F680}".repeat(200)}))'
node -e 'require("fs").writeFileSync("data/t201emoji.json", JSON.stringify({title:"\u{1F680}".repeat(201)}))'
node -e 'require("fs").writeFileSync("data/tunicode.json", JSON.stringify({title:"Café ☕ 日本語 \u{1F680}"}))'
```

Save a todo id for later cases (run after the server is up, see TC-01):

```bash
ID=$(curl -s -X POST $B/todos -H "$J" -d '{"title":"Buy milk"}' | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).id'); echo $ID
```

## 3. Match rules

- **Status**: exact match on the HTTP status line.
- **`id`**: format only — UUID v4, regex `^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`.
- **`createdAt`**: format only — ISO 8601 UTC, regex `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$`.
- **All other fields**: exact match. A todo has exactly the keys `id`, `title`, `done`, `createdAt`.
- **Error shape `E(CODE, field...)`**: body is `{"error":{"code":"CODE","message":<non-empty string>,"details":[...]}}`. For `VALIDATION_ERROR`, `details` contains one entry with `"field":"<name>"` for each listed field. For other codes, `details` may be empty or absent. Header `Content-Type` starts with `application/json`. No stack trace, file path or `stack` key.

Priority: **P0** = critical (blocks release) · **P1** = important · **P2** = minor.

## 4. Cases

Start each section with the server running on a clean store unless the case says otherwise.

### 4.1 Create — POST /todos

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-01 | P0 | Create with title only | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"Buy milk"}'` | `201`. Body `{"id":<uuid>,"title":"Buy milk","done":false,"createdAt":<iso>}`. |
| TC-02 | P1 | Create with done true | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"Done task","done":true}'` | `201`. `"title":"Done task"`, `"done":true`. |
| TC-03 | P1 | Title is trimmed | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"   Walk dog   "}'` | `201`. `"title":"Walk dog"`. |
| TC-04 | P0 | Title exactly 200 chars | `curl -s -i -X POST $B/todos -H "$J" -d @data/t200.json` | `201`. `title` is 200 × `a`. |
| TC-05 | P0 | Title 201 chars | `curl -s -i -X POST $B/todos -H "$J" -d @data/t201.json` | `400`. `E(VALIDATION_ERROR, title)`. |
| TC-06 | P1 | 200 chars plus outer spaces | `curl -s -i -X POST $B/todos -H "$J" -d @data/t200pad.json` | `201`. `title` is 200 × `a` (length checked after trim). |
| TC-07 | P0 | Title missing | `curl -s -i -X POST $B/todos -H "$J" -d '{}'` | `400`. `E(VALIDATION_ERROR, title)`. |
| TC-08 | P0 | Title empty | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":""}'` | `400`. `E(VALIDATION_ERROR, title)`. |
| TC-09 | P1 | Title only whitespace | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"  \t  "}'` | `400`. `E(VALIDATION_ERROR, title)`. |
| TC-10 | P1 | Title null | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":null}'` | `400`. `E(VALIDATION_ERROR, title)`. |
| TC-11 | P1 | Title is a number | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":123}'` | `400`. `E(VALIDATION_ERROR, title)`. |
| TC-12 | P1 | done is string "true" | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","done":"true"}'` | `400`. `E(VALIDATION_ERROR, done)`. |
| TC-13 | P1 | done is 1 | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","done":1}'` | `400`. `E(VALIDATION_ERROR, done)`. |
| TC-14 | P1 | Two broken fields | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"","done":"no"}'` | `400`. `E(VALIDATION_ERROR, title, done)` — both listed. |
| TC-15 | P0 | Client sets id and createdAt | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","id":"abc","createdAt":"2000-01-01T00:00:00.000Z"}'` | `400`. `E(VALIDATION_ERROR, id, createdAt)`. Then `curl -s $B/todos` shows no todo with title `x`. |
| TC-16 | P2 | Unknown field | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","foo":1}'` | `400`. `E(VALIDATION_ERROR, foo)`. |
| TC-17 | P1 | Body is an array | `curl -s -i -X POST $B/todos -H "$J" -d '[{"title":"x"}]'` | `400`. `E(VALIDATION_ERROR)`. |
| TC-18 | P0 | Malformed JSON | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x"'` | `400`. `E(INVALID_JSON)`. Body is JSON, not HTML. |
| TC-19 | P1 | No body | `curl -s -i -X POST $B/todos -H "$J"` | `400`. `E(VALIDATION_ERROR)`. |
| TC-20 | P1 | Unicode and emoji title (body from UTF-8 file; Windows curl mangles non-ASCII on the command line) | `curl -s -o data/r20.json -w '%{http_code}\n' -X POST $B/todos -H "$J" -d @data/tunicode.json`; then `node -e 'const fs=require("fs"),r=JSON.parse(fs.readFileSync("data/r20.json","utf8")),t=JSON.parse(fs.readFileSync("data/tunicode.json","utf8")).title;console.log(r.title===t);fs.writeFileSync("data/r20id.txt",r.id)'`; then `curl -s $B/todos/$(cat data/r20id.txt) \| node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).title===JSON.parse(require("fs").readFileSync("data/tunicode.json","utf8")).title'` | Prints `201`, then `true`, then `true`. Title is `Café ☕ 日本語 🚀`, stored and returned unchanged. |

### 4.2 Read — GET /todos, GET /todos/:id

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-21 | P1 | List with no data file | Stop server. `rm -f data/qa-todos.json`. Start. `curl -s -i $B/todos` | `200`. Body `[]`. |
| TC-22 | P0 | List is oldest first | `curl -s -X POST $B/todos -H "$J" -d '{"title":"first"}'`; `curl -s -X POST $B/todos -H "$J" -d '{"title":"second"}'`; `curl -s -i $B/todos` | `200`. Array. `first` comes before `second`. `createdAt` values do not decrease. |
| TC-23 | P0 | Get one by id | Set `ID` (section 2). `curl -s -i $B/todos/$ID` | `200`. `"id":"$ID"`, `"title":"Buy milk"`, `"done":false`, `createdAt` format OK. |
| TC-24 | P0 | Get unknown id | `curl -s -i $B/todos/$NOID` | `404`. `E(NOT_FOUND)`. |
| TC-25 | P1 | Get non-UUID id | `curl -s -i $B/todos/not-a-uuid` | `404` (not 400). `E(NOT_FOUND)`. |

### 4.3 Update — PATCH /todos/:id (uses `ID` from section 2)

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-26 | P0 | Mark done | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d '{"done":true}'` | `200`. `"done":true`, `"title":"Buy milk"`. `id` and `createdAt` equal the values from TC-23. |
| TC-27 | P0 | Change title only | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d '{"title":"Buy oat milk"}'` | `200`. `"title":"Buy oat milk"`, `"done":true` (kept from TC-26). |
| TC-28 | P1 | Empty object | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d '{}'` | `400`. `E(VALIDATION_ERROR)`; message says title or done is required. |
| TC-29 | P1 | Title 201 chars | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d @data/t201.json` | `400`. `E(VALIDATION_ERROR, title)`. Then `curl -s $B/todos/$ID` still has `"title":"Buy oat milk"`. |
| TC-30 | P0 | Change id and createdAt | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d '{"id":"x","createdAt":"2000-01-01T00:00:00.000Z"}'` | `400`. `E(VALIDATION_ERROR, id, createdAt)`. Then `curl -s $B/todos/$ID` is unchanged. |
| TC-31 | P1 | done not boolean | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d '{"done":"yes"}'` | `400`. `E(VALIDATION_ERROR, done)`. |
| TC-32 | P1 | Unknown id, valid body | `curl -s -i -X PATCH $B/todos/$NOID -H "$J" -d '{"done":true}'` | `404`. `E(NOT_FOUND)`. |
| TC-33 | P1 | Unknown id, bad body | `curl -s -i -X PATCH $B/todos/$NOID -H "$J" -d '{"done":"yes"}'` | `404` (id check first, not 400). `E(NOT_FOUND)`. |
| TC-34 | P1 | Malformed JSON | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d '{"done":'` | `400`. `E(INVALID_JSON)`. |

### 4.4 Delete — DELETE /todos/:id

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-35 | P0 | Delete existing | `curl -s -i -X DELETE $B/todos/$ID`; then `curl -s -i $B/todos/$ID` | First: `204`, empty body. Second: `404`, `E(NOT_FOUND)`. |
| TC-36 | P1 | Delete twice | `curl -s -i -X DELETE $B/todos/$ID` | `404`. `E(NOT_FOUND)`. |
| TC-37 | P2 | Delete non-UUID | `curl -s -i -X DELETE $B/todos/abc` | `404`. `E(NOT_FOUND)`. |

### 4.5 Routing, persistence, robustness

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-38 | P1 | Unknown route | `curl -s -i $B/nope` | `404`. `E(NOT_FOUND)` as JSON, not Express HTML "Cannot GET". |
| TC-39 | P2 | PUT not supported | Create a todo, set `ID`. `curl -s -i -X PUT $B/todos/$ID -H "$J" -d '{"title":"x"}'` | `404`. `E(NOT_FOUND)`. `GET /todos/$ID` unchanged. |
| TC-40 | P0 | Data survives restart | `curl -s -X POST $B/todos -H "$J" -d '{"title":"persist me"}'` (note `id`, `createdAt`). Stop. Start with same command. `curl -s -i $B/todos` | `200`. `persist me` is listed with the same `id` and `createdAt`. |
| TC-41 | P1 | File created on first write | Stop. `rm -f data/qa-todos.json`. Start. `curl -s -X POST $B/todos -H "$J" -d '{"title":"one"}'`; `node -pe 'JSON.parse(require("fs").readFileSync("data/qa-todos.json","utf8")).length'` | File exists. Prints `1`. |
| TC-42 | P0 | Corrupt data file at startup | Stop. `printf '{not json' > data/qa-todos.json`. `DATA_FILE=data/qa-todos.json npm start; echo "exit=$?"`; `cat data/qa-todos.json` | Server logs an error and stops by itself. `exit=` is not `0`. File still contains `{not json`. |
| TC-43 | P0 | Parallel writes | Stop. `rm -f data/qa-todos.json`. Start. `for i in $(seq 1 50); do curl -s -o /dev/null -X POST $B/todos -H "$J" -d '{"title":"p"}' & done; wait`; `curl -s $B/todos \| node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).length'` | Prints `50`. Restart server: `GET /todos` still has 50 items (file is valid JSON). |
| TC-44 | P1 | PORT override | Stop. `PORT=3100 DATA_FILE=data/qa-todos.json npm start`. `curl -s -i http://localhost:3100/todos` | `200`. Afterwards restart on 3000. |

### 4.6 Security

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-45 | P0 | No stack trace in errors | Review bodies of TC-17, TC-18, TC-34, TC-38, TC-48, TC-50 | No `stack` key, no `at ` + `.js:` lines, no `F:\` / `node_modules` paths. |
| TC-46 | P1 | Script tag stored as plain data | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"<script>alert(1)</script>"}'` | `201`. `"title":"<script>alert(1)</script>"` exactly. `Content-Type` starts with `application/json`. |
| TC-47 | P1 | Path traversal in id | `curl -s -i --path-as-is "$B/todos/..%2F..%2Fpackage.json"` | `404`. `E(NOT_FOUND)`. Body does not contain `"dependencies"`. |
| TC-48 | P1 | Prototype pollution key | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","__proto__":{"done":true}}'`; then `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"y"}'` | First: `400`, `E(VALIDATION_ERROR, __proto__)`. Second: `201`, `"done":false`. |
| TC-49 | P1 | Body sent as text/plain | `curl -s -i -X POST $B/todos -H 'Content-Type: text/plain' -d '{"title":"x"}'` | `400`. `E(VALIDATION_ERROR)`. No todo created. |
| TC-50 | P1 | Very large body (200 KB, over the 100 KB limit) | `curl -s -i -X POST $B/todos -H "$J" -d @data/tbig.json`; then `curl -s -i $B/todos` | First: `413`. `E(PAYLOAD_TOO_LARGE)`. Second: `200` (server still up). |
| TC-51 | P1 | 200 emoji title (200 code points, 400 UTF-16 units) | `curl -s -i -X POST $B/todos -H "$J" -d @data/t200emoji.json` | `201`. `title` is 200 × 🚀 (length counted in code points). |
| TC-52 | P1 | 201 emoji title | `curl -s -i -X POST $B/todos -H "$J" -d @data/t201emoji.json` | `400`. `E(VALIDATION_ERROR, title)`. |

## 5. Summary

52 cases · **P0 (critical): 18** · P1: 31 · P2: 3

Changelog: `653622d` v1. `0e26637` v2: TC-50 now expects exactly `413 PAYLOAD_TOO_LARGE`; TC-51 is P1 and expects `201` (code points); TC-52 added (201 emoji → `400`). Spec `03d87b6`. v3: TC-20 sends the body from a UTF-8 fixture file (Windows curl changed non-ASCII args to `?`).

## 6. Cleanup

Stop the server. `rm -f data/qa-todos.json data/t200.json data/t201.json data/t200pad.json data/tbig.json data/t200emoji.json data/t201emoji.json data/tunicode.json data/r20.json data/r20id.txt`

## 7. Report

Write `reports/test-report-todo-api-<run>.md`: code commit tested, then one row per case — ID, PASS / FAIL / N-A, actual status, short note (actual body on FAIL).
