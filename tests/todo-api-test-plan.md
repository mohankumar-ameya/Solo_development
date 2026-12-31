# Test Plan: Todo List REST API (base + round 2)

Specs: `docs/spec-todo-api.md` + `docs/spec-todo-round-2.md` (commit `b285aa9`) · Branch: `todo-api-fresh` · Code tested: `7077e72`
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

## 2. Session setup (paste once in the test terminal, from repo root)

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
node -e 'require("fs").writeFileSync("data/t200emoji.json", JSON.stringify({title:String.fromCodePoint(128640).repeat(200)}))'
node -e 'require("fs").writeFileSync("data/t201emoji.json", JSON.stringify({title:String.fromCodePoint(128640).repeat(201)}))'
node -e 'require("fs").writeFileSync("data/tunicode.json", JSON.stringify({title:String.fromCodePoint(67,97,102,233,32,9749,32,26085,26412,35486,32,128640)}))'
node -e 'require("fs").writeFileSync("data/round1.json", JSON.stringify([{id:"11111111-1111-4111-8111-111111111111",title:"old one",done:false,createdAt:"2026-01-01T00:00:00.000Z"},{id:"22222222-2222-4222-8222-222222222222",title:"old two",done:true,createdAt:"2026-01-02T00:00:00.000Z"}],null,2))'
# helpers: print titles of a list response in order; look up an id by title
titles() { node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).map(t=>t.title).join(",")'; }
idof() { curl -s "$B/todos" | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).find(t=>t.title==='$1').id"; }
```

All fixture files are built from ASCII-only commands. Windows curl changes non-ASCII command-line text to `?`, so Unicode bodies always come from a file (`-d @file`).

Save a todo id for later cases (run after the server is up, see TC-01):

```bash
ID=$(curl -s -X POST $B/todos -H "$J" -d '{"title":"Buy milk"}' | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).id'); echo $ID
```

## 3. Match rules

- **Status**: exact match on the HTTP status line.
- **`id`**: format only — UUID v4, regex `^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`.
- **`createdAt`**: format only — ISO 8601 UTC, regex `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$`.
- **All other fields**: exact match. A todo has exactly the keys `id`, `title`, `done`, `priority`, `dueDate`, `createdAt`. Unless a case says otherwise, `"priority":"medium"` and `"dueDate":null`.
- **List order**: compare the output of `| titles` exactly (comma-separated titles).
- **Error shape `E(CODE, field...)`**: body is `{"error":{"code":"CODE","message":<non-empty string>,"details":[...]}}`. For `VALIDATION_ERROR`, `details` contains one entry with `"field":"<name>"` for each listed field. For other codes, `details` may be empty or absent. Header `Content-Type` starts with `application/json`. No stack trace, file path or `stack` key.

Priority: **P0** = critical (blocks release) · **P1** = important · **P2** = minor.

## 4. Cases — base (regression)

Start each section with the server running on a clean store unless the case says otherwise.

### 4.1 Create — POST /todos

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-01 | P0 | Create with title only | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"Buy milk"}'` | `201`. Body `{"id":<uuid>,"title":"Buy milk","done":false,"priority":"medium","dueDate":null,"createdAt":<iso>}`. |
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
| TC-20 | P1 | Unicode and emoji title (body from UTF-8 file) | `curl -s -o data/r20.json -w '%{http_code}\n' -X POST $B/todos -H "$J" -d @data/tunicode.json`; then `node -e 'const fs=require("fs"),r=JSON.parse(fs.readFileSync("data/r20.json","utf8")),t=JSON.parse(fs.readFileSync("data/tunicode.json","utf8")).title;console.log(r.title===t);fs.writeFileSync("data/r20id.txt",r.id)'`; then `curl -s $B/todos/$(cat data/r20id.txt) \| node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).title===JSON.parse(require("fs").readFileSync("data/tunicode.json","utf8")).title'` | Prints `201`, then `true`, then `true`. Title is `Café ☕ 日本語 🚀`, stored and returned unchanged. |

### 4.2 Read — GET /todos, GET /todos/:id

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-21 | P1 | List with no data file | Stop server. `rm -f data/qa-todos.json`. Start. `curl -s -i $B/todos` | `200`. Body `[]`. |
| TC-22 | P0 | List is newest first (changed in round 2) | `curl -s -X POST $B/todos -H "$J" -d '{"title":"first"}'`; `sleep 0.1`; `curl -s -X POST $B/todos -H "$J" -d '{"title":"second"}'`; `curl -s $B/todos \| titles` | Prints `second,first`. |
| TC-23 | P0 | Get one by id | Set `ID` (section 2). `curl -s -i $B/todos/$ID` | `200`. `"id":"$ID"`, `"title":"Buy milk"`, `"done":false`, `"priority":"medium"`, `"dueDate":null`, `createdAt` format OK. |
| TC-24 | P0 | Get unknown id | `curl -s -i $B/todos/$NOID` | `404`. `E(NOT_FOUND)`. |
| TC-25 | P1 | Get non-UUID id | `curl -s -i $B/todos/not-a-uuid` | `404` (not 400). `E(NOT_FOUND)`. |

### 4.3 Update — PATCH /todos/:id (uses `ID` from section 2)

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-26 | P0 | Mark done | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d '{"done":true}'` | `200`. `"done":true`, `"title":"Buy milk"`. `id` and `createdAt` equal the values from TC-23. |
| TC-27 | P0 | Change title only | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d '{"title":"Buy oat milk"}'` | `200`. `"title":"Buy oat milk"`, `"done":true` (kept from TC-26). |
| TC-28 | P1 | Empty object | `curl -s -i -X PATCH $B/todos/$ID -H "$J" -d '{}'` | `400`. `E(VALIDATION_ERROR)`; message names `title`, `done`, `priority`, `dueDate` (at least one required). |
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
| TC-40 | P0 | Data survives restart | `curl -s -X POST $B/todos -H "$J" -d '{"title":"persist me","priority":"high","dueDate":"2027-05-01"}'` (note `id`, `createdAt`). Stop. Start with same command. `curl -s -i $B/todos` | `200`. `persist me` is listed with the same `id`, `createdAt`, `"priority":"high"`, `"dueDate":"2027-05-01"`. |
| TC-41 | P1 | File created on first write | Stop. `rm -f data/qa-todos.json`. Start. `curl -s -X POST $B/todos -H "$J" -d '{"title":"one"}'`; `node -pe 'JSON.parse(require("fs").readFileSync("data/qa-todos.json","utf8")).length'` | File exists. Prints `1`. |
| TC-42 | P0 | Corrupt data file at startup | Stop. `printf '{not json' > data/qa-todos.json`. `DATA_FILE=data/qa-todos.json npm start; echo "exit=$?"`; `cat data/qa-todos.json` | Server logs an error and stops by itself. `exit=` is not `0`. File still contains `{not json`. |
| TC-43 | P0 | Parallel writes | Stop. `rm -f data/qa-todos.json`. Start. `for i in $(seq 1 50); do curl -s -o /dev/null -X POST $B/todos -H "$J" -d '{"title":"p"}' & done; wait`; `curl -s $B/todos \| node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).length'` | Prints `50`. Restart server: `GET /todos` still has 50 items (file is valid JSON). |
| TC-44 | P1 | PORT override | Stop. `PORT=3100 DATA_FILE=data/qa-todos.json npm start`. `curl -s -i http://localhost:3100/todos` | `200`. Afterwards restart on 3000. |

### 4.6 Security

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-45 | P0 | No stack trace in errors | Review bodies of TC-17, TC-18, TC-34, TC-38, TC-48, TC-50, TC-93, TC-102 | No `stack` key, no `at ` + `.js:` lines, no `F:\` / `node_modules` paths. |
| TC-46 | P1 | Script tag stored as plain data | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"<script>alert(1)</script>"}'` | `201`. `"title":"<script>alert(1)</script>"` exactly. `Content-Type` starts with `application/json`. |
| TC-47 | P1 | Path traversal in id | `curl -s -i --path-as-is "$B/todos/..%2F..%2Fpackage.json"` | `404`. `E(NOT_FOUND)`. Body does not contain `"dependencies"`. |
| TC-48 | P1 | Prototype pollution key | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","__proto__":{"done":true}}'`; then `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"y"}'` | First: `400`, `E(VALIDATION_ERROR, __proto__)`. Second: `201`, `"done":false`. |
| TC-49 | P1 | Body sent as text/plain | `curl -s -i -X POST $B/todos -H 'Content-Type: text/plain' -d '{"title":"x"}'` | `400`. `E(VALIDATION_ERROR)`. No todo created. |
| TC-50 | P1 | Very large body (200 KB, over the 100 KB limit) | `curl -s -i -X POST $B/todos -H "$J" -d @data/tbig.json`; then `curl -s -i $B/todos` | First: `413`. `E(PAYLOAD_TOO_LARGE)`. Second: `200` (server still up). |
| TC-51 | P1 | 200 emoji title (200 code points, 400 UTF-16 units) | `curl -s -i -X POST $B/todos -H "$J" -d @data/t200emoji.json` | `201`. `title` is 200 × 🚀 (length counted in code points). |
| TC-52 | P1 | 201 emoji title | `curl -s -i -X POST $B/todos -H "$J" -d @data/t201emoji.json` | `400`. `E(VALIDATION_ERROR, title)`. |

## 5. Cases — round 2

Restart on a clean store before 5.1: Stop. `rm -f data/qa-todos.json`. Start.

### 5.1 Priority

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-53 | P0 | Create with priority high | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"p-high","priority":"high"}'` | `201`. `"priority":"high"`, `"dueDate":null`, `"done":false`. |
| TC-54 | P1 | Create with priority low | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"p-low","priority":"low"}'` | `201`. `"priority":"low"`. |
| TC-55 | P0 | Priority not in list | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","priority":"urgent"}'` | `400`. `E(VALIDATION_ERROR, priority)`. |
| TC-56 | P1 | Priority wrong case | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","priority":"High"}'` | `400`. `E(VALIDATION_ERROR, priority)`. |
| TC-57 | P2 | Priority with space | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","priority":" high"}'` | `400`. `E(VALIDATION_ERROR, priority)`. |
| TC-58 | P1 | Priority null | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","priority":null}'` | `400`. `E(VALIDATION_ERROR, priority)`. |
| TC-59 | P2 | Priority number | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","priority":1}'` | `400`. `E(VALIDATION_ERROR, priority)`. |
| TC-60 | P0 | PATCH priority only | `P=$(idof p-high)`; `curl -s -i -X PATCH $B/todos/$P -H "$J" -d '{"priority":"low"}'` | `200`. `"priority":"low"`, `"title":"p-high"`, `"done":false`, `"dueDate":null`. |
| TC-61 | P1 | PATCH bad priority | `curl -s -i -X PATCH $B/todos/$P -H "$J" -d '{"priority":"x"}'`; then `curl -s $B/todos/$P` | First: `400`, `E(VALIDATION_ERROR, priority)`. Second: `"priority":"low"` (unchanged). |

### 5.2 Due date

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-62 | P0 | Create with due date | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"d-ok","dueDate":"2027-01-15"}'` | `201`. `"dueDate":"2027-01-15"`, `"priority":"medium"`. |
| TC-63 | P1 | Create with dueDate null | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"d-null","dueDate":null}'` | `201`. `"dueDate":null`. |
| TC-64 | P1 | Past date allowed | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"d-past","dueDate":"2020-01-01"}'` | `201`. `"dueDate":"2020-01-01"`. |
| TC-65 | P0 | Impossible day | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","dueDate":"2027-02-30"}'` | `400`. `E(VALIDATION_ERROR, dueDate)`. |
| TC-66 | P1 | Month 13 | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","dueDate":"2027-13-01"}'` | `400`. `E(VALIDATION_ERROR, dueDate)`. |
| TC-67 | P1 | No zero padding | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","dueDate":"2027-1-5"}'` | `400`. `E(VALIDATION_ERROR, dueDate)`. |
| TC-68 | P1 | Full timestamp | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","dueDate":"2027-01-15T10:00:00Z"}'` | `400`. `E(VALIDATION_ERROR, dueDate)`. |
| TC-69 | P1 | Leap day in leap year | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"d-leap","dueDate":"2028-02-29"}'` | `201`. `"dueDate":"2028-02-29"`. |
| TC-70 | P1 | Leap day in non-leap year | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","dueDate":"2027-02-29"}'` | `400`. `E(VALIDATION_ERROR, dueDate)`. |
| TC-71 | P2 | Due date as number | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","dueDate":20270115}'` | `400`. `E(VALIDATION_ERROR, dueDate)`. |
| TC-72 | P2 | Due date empty string | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","dueDate":""}'` | `400`. `E(VALIDATION_ERROR, dueDate)`. |
| TC-73 | P0 | PATCH set, then clear with null | `D=$(idof d-null)`; `curl -s -i -X PATCH $B/todos/$D -H "$J" -d '{"dueDate":"2027-06-30"}'`; then `curl -s -i -X PATCH $B/todos/$D -H "$J" -d '{"dueDate":null}'` | First: `200`, `"dueDate":"2027-06-30"`. Second: `200`, `"dueDate":null`, `"title":"d-null"` unchanged. |
| TC-74 | P1 | Three broken fields together | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","done":"no","priority":"x","dueDate":"bad"}'` | `400`. `E(VALIDATION_ERROR, done, priority, dueDate)` — all three listed. |
| TC-75 | P1 | PATCH unknown id + bad new field | `curl -s -i -X PATCH $B/todos/$NOID -H "$J" -d '{"priority":"x"}'` | `404` (id check first). `E(NOT_FOUND)`. |

### 5.3 List filter and sort

Setup (clean store, run in order; `sleep` makes `createdAt` distinct):

```bash
curl -s -o /dev/null -X POST $B/todos -H "$J" -d '{"title":"A","dueDate":"2027-03-01"}'; sleep 0.1
curl -s -o /dev/null -X POST $B/todos -H "$J" -d '{"title":"B"}'; sleep 0.1
curl -s -o /dev/null -X POST $B/todos -H "$J" -d '{"title":"C","dueDate":"2027-01-15"}'; sleep 0.1
curl -s -o /dev/null -X POST $B/todos -H "$J" -d '{"title":"D","dueDate":"2027-01-15","done":true}'
```

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-76 | P0 | Default order newest first | `curl -s $B/todos \| titles` | `D,C,B,A`. |
| TC-77 | P1 | sort=created explicit | `curl -s "$B/todos?sort=created" \| titles` | `D,C,B,A`. |
| TC-78 | P0 | sort=due: soonest first, tie newest first, null last | `curl -s "$B/todos?sort=due" \| titles` | `D,C,A,B`. |
| TC-79 | P0 | done=true filter | `curl -s -i "$B/todos?done=true"`; `curl -s "$B/todos?done=true" \| titles` | `200`. `D`. |
| TC-80 | P0 | done=false filter | `curl -s "$B/todos?done=false" \| titles` | `C,B,A`. |
| TC-81 | P1 | Filter + sort combined | `curl -s "$B/todos?done=false&sort=due" \| titles` | `C,A,B`. |
| TC-82 | P1 | done=yes | `curl -s -i "$B/todos?done=yes"` | `400`. `E(VALIDATION_ERROR, done)`. |
| TC-83 | P2 | done=TRUE (case) | `curl -s -i "$B/todos?done=TRUE"` | `400`. `E(VALIDATION_ERROR, done)`. |
| TC-84 | P2 | done empty | `curl -s -i "$B/todos?done="` | `400`. `E(VALIDATION_ERROR, done)`. |
| TC-85 | P1 | sort=foo | `curl -s -i "$B/todos?sort=foo"` | `400`. `E(VALIDATION_ERROR, sort)`. |
| TC-86 | P2 | sort=DUE (case) | `curl -s -i "$B/todos?sort=DUE"` | `400`. `E(VALIDATION_ERROR, sort)`. |
| TC-87 | P1 | Both params invalid | `curl -s -i "$B/todos?done=yes&sort=foo"` | `400`. `E(VALIDATION_ERROR, done, sort)` — both listed. |
| TC-88 | P1 | Repeated done param | `curl -s -i "$B/todos?done=true&done=false"` | `400`. `E(VALIDATION_ERROR, done)`. |
| TC-89 | P2 | Unknown param ignored | `curl -s -i "$B/todos?page=2"`; `curl -s "$B/todos?page=2" \| titles` | `200`. `D,C,B,A`. |

### 5.4 Toggle — PATCH /todos/:id/toggle (uses the 5.3 data)

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-90 | P0 | Toggle false → true | `T=$(idof B)`; `curl -s -i -X PATCH $B/todos/$T/toggle` | `200`. `"title":"B"`, `"done":true`, `"priority":"medium"`, `"dueDate":null`; `id` = `$T`. |
| TC-91 | P0 | Toggle true → false | `curl -s -i -X PATCH $B/todos/$T/toggle` | `200`. `"done":false`. |
| TC-92 | P1 | Valid JSON body is ignored | `curl -s -i -X PATCH $B/todos/$T/toggle -H "$J" -d '{"done":false,"title":"hacked","foo":1}'` | `200`. `"done":true`, `"title":"B"` (body ignored). |
| TC-93 | P1 | Malformed JSON body | `curl -s -i -X PATCH $B/todos/$T/toggle -H "$J" -d '{"done":'`; then `curl -s $B/todos/$T` | First: `400`, `E(INVALID_JSON)`. Second: `"done":true` (unchanged). |
| TC-94 | P0 | Toggle unknown id | `curl -s -i -X PATCH $B/todos/$NOID/toggle` | `404`. `E(NOT_FOUND)`. |
| TC-95 | P2 | Toggle non-UUID id | `curl -s -i -X PATCH $B/todos/abc/toggle` | `404`. `E(NOT_FOUND)`. |
| TC-96 | P2 | Wrong method on toggle | `curl -s -i -X POST $B/todos/$T/toggle` | `404`. `E(NOT_FOUND)`. `done` unchanged. |
| TC-97 | P1 | Toggle persists after restart | Stop. Start. `curl -s $B/todos/$T` | `200`. `"done":true`. |

### 5.5 Old data (round 1 file)

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-98 | P0 | Round 1 file loads with defaults | Stop. `cp data/round1.json data/qa-todos.json`. Start. `curl -s -i $B/todos` | Server starts. `200`. Two todos, order `old two,old one`. Each has exactly the 6 keys, `"priority":"medium"`, `"dueDate":null`; ids and `createdAt` equal the fixture values. |
| TC-99 | P1 | No rewrite at startup | Right after TC-98 (no writes yet): `cmp data/round1.json data/qa-todos.json && echo same` | Prints `same`. |
| TC-100 | P1 | Defaults written back on next save | `curl -s -X PATCH $B/todos/11111111-1111-4111-8111-111111111111 -H "$J" -d '{"title":"old one edited"}'`; then `node -pe 'JSON.parse(require("fs").readFileSync("data/qa-todos.json","utf8")).every(t=>t.priority==="medium"&&t.dueDate===null)'` | PATCH response `200`, `"title":"old one edited"`, `"priority":"medium"`, `"dueDate":null`. Node prints `true`. |
| TC-101 | P1 | Old todos in sort=due and toggle | `curl -s -X POST $B/todos -H "$J" -d '{"title":"new due","dueDate":"2027-01-01"}'`; `curl -s "$B/todos?sort=due" \| titles`; `curl -s -i -X PATCH $B/todos/22222222-2222-4222-8222-222222222222/toggle` | Titles: `new due,old two,old one edited`. Toggle: `200`, `"done":false`. |

### 5.6 Security (round 2)

| ID | Pri | Case | Command | Expected |
|---|---|---|---|---|
| TC-102 | P1 | Query param as array/object (qs injection) | `curl -s -i -g "$B/todos?done[]=true"`; `curl -s -i -g "$B/todos?sort[\$ne]=x"` | Both `400`. First `E(VALIDATION_ERROR, done)`, second `E(VALIDATION_ERROR, sort)`. Server still up. |
| TC-103 | P2 | Script text as due date | `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"x","dueDate":"<script>"}'` | `400`. `E(VALIDATION_ERROR, dueDate)`. |

## 6. Summary

103 cases · **P0 (critical): 32** · P1: 57 · P2: 14

Changelog: `653622d` v1. `0e26637` v2: TC-50 expects `413 PAYLOAD_TOO_LARGE`; TC-51/52 count code points. `4178bc0` v3: TC-20 body from a UTF-8 file. v4 (round 2, code `7077e72`): base cases updated for 6 keys and newest-first order (TC-01, TC-22, TC-23, TC-28, TC-40); fixtures now ASCII-only commands; TC-53–TC-103 added for priority, due date, filter/sort, toggle, old data.

## 7. Cleanup

Stop the server. `rm -f data/qa-todos.json data/t200.json data/t201.json data/t200pad.json data/tbig.json data/t200emoji.json data/t201emoji.json data/tunicode.json data/r20.json data/r20id.txt data/round1.json`

## 8. Report

Write `reports/test-report-todo-api-<run>.md`: code commit tested, then one row per case — ID, PASS / FAIL / N-A, actual status, short note (actual body on FAIL).
