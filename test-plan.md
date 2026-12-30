# Test Plan: todo-enhancements (round 2)

- Feature branch: `feature/todo-enhancements`
- Spec: `docs/spec-todo-enhancements.md` (builds on `docs/spec-todo-api.md`)
- Code under test: commit `28f0d89`
- Author: QA Engineer
- Runner: Test Execution Engineer
- Shell: Git Bash on Windows. All commands are bash and ASCII-only.
- This file replaces the round-1 plan. The round-1 plan is in git history (commit `58dff12`). TC22 keeps a round-1 regression subset.

## Prerequisites

| Item | Command / value |
|---|---|
| Node | Node 18+ to run the server (this machine has Node 24). Check: `node -v` |
| Get code | `cd /f/Solo_development && git fetch origin && git checkout feature/todo-enhancements && git pull` |
| Install | `npm install` |
| Start | `npm start` (port 3000). Use the `start_server` helper below. |
| Base URL | `export B=http://localhost:3000` |
| Scratch folder | `mkdir -p data/qa` (`data/` is in `.gitignore`) |

### Helpers (paste once into the shell)

```bash
export B=http://localhost:3000
stop_server() { PID=$(netstat -ano | grep ':3000 ' | grep LISTENING | awk '{print $5}' | head -1); [ -n "$PID" ] && taskkill //PID "$PID" //F > /dev/null; sleep 1; }
start_server() { npm start > /tmp/todo-server.log 2>&1 & sleep 2; }
reset_store() { stop_server; rm -f data/todos.json; start_server; curl -s "$B/todos"; echo; }
ids() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).map(t=>t.id).join(',')))"; }
```

- `stop_server` kills only the process listening on port 3000. Do not kill all `node.exe` processes; other tools on this machine use Node.
- `reset_store` must print `[]`.
- `ids` reads a JSON array on stdin and prints the ids in order, for example `4,3,2,1`.

### How to run the plan

1. Run `reset_store` once before TC01.
2. Run the cases **in order, TC01 to TC27**. Phase A (TC01-TC24) builds state step by step; expected ids assume this order. Phase B (TC25-TC27) loads fixture files.
3. Each curl prints the body, then a line `HTTP <status>`.
4. Check `status` and `error.code`. Do not fail a case only because `error.message` text differs.
5. Every error body has the shape `{"error":{"code":"...","message":"..."}}`.
6. Every todo in every response has exactly 6 keys: `id, title, done, priority, dueDate, createdAt`. A todo without a due date has `"dueDate":null` (key present).
7. Query strings with `[`, `]`, `$`, `'` or spaces are written pre-encoded (`%5B`, `%5D`, `%24`, `%27`, `%20`).

## Summary

| ID | Title | Type | Priority |
|---|---|---|---|
| TC01 | Create with defaults (priority medium, dueDate null) | Happy | critical |
| TC02 | Create with priority and dueDate | Happy | critical |
| TC03 | Create with low priority, done=true | Happy | high |
| TC04 | Create with explicit dueDate null | Edge (null) | medium |
| TC05 | Default list is newest first; sort=created same | Happy | critical |
| TC06 | sort=due: earliest first, nulls last | Happy | critical |
| TC07 | done filter true / false | Happy | critical |
| TC08 | done filter + sort=due combined | Happy | high |
| TC09 | PATCH priority and dueDate | Happy | high |
| TC10 | PATCH dueDate null clears it and moves todo to end | Edge (null) | high |
| TC11 | Toggle twice returns to start, other fields unchanged | Happy | critical |
| TC12 | Toggle ignores body (junk JSON, extra fields) | Edge | high |
| TC13 | Filter that matches nothing returns [] | Edge (empty) | medium |
| TC14 | Invalid priority values | Error (400) | high |
| TC15 | dueDate calendar and format validation | Edge / Error | high |
| TC16 | Past dates and century leap years | Edge | medium |
| TC17 | Invalid query values | Error (400) | high |
| TC18 | Unknown query params ignored | Edge | low |
| TC19 | Invalid PATCH does not change data | Error (400) | high |
| TC20 | Toggle with malformed or unknown id | Error (400/404) | high |
| TC21 | Other methods on /toggle | Error (404) | medium |
| TC22 | Round-1 regression subset | Error / Happy | high |
| TC23 | Query-string injection and prototype keys | Security | critical |
| TC24 | Type confusion in priority / dueDate body | Security | high |
| TC25 | Round-1 data file loads; not rewritten until a write | Edge (compat) | critical |
| TC26 | sort=due with all nulls equals default order | Edge | medium |
| TC27 | Tie-breaks with equal createdAt | Edge | high |

**27 cases: 8 critical, 13 high, 5 medium, 1 low.**

Auth is a non-goal in both specs. There are no auth cases.

---

## Phase A - fresh store

Precondition: `reset_store` printed `[]`.

### TC01 - Create with defaults - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"A"}'
```

Expected: `HTTP 201`. Body `{"id":1,"title":"A","done":false,"priority":"medium","dueDate":null,"createdAt":"<ISO UTC>"}`. Exactly 6 keys; `dueDate` key is present with `null`.

### TC02 - Create with priority and dueDate - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"B","priority":"high","dueDate":"2027-01-01"}'
```

Expected: `HTTP 201`. Body `{"id":2,"title":"B","done":false,"priority":"high","dueDate":"2027-01-01","createdAt":"<ISO UTC>"}`.

### TC03 - Create with low priority, done=true - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"C","priority":"low","dueDate":"2026-06-15","done":true}'
```

Expected: `HTTP 201`. `id` 3, `done` true, `priority` "low", `dueDate` "2026-06-15".

### TC04 - Create with explicit dueDate null - medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"D","dueDate":null}'
```

Expected: `HTTP 201`. `id` 4, `priority` "medium", `dueDate` null.

State now:

| id | done | priority | dueDate |
|---|---|---|---|
| 1 | false | medium | null |
| 2 | false | high | 2027-01-01 |
| 3 | true | low | 2026-06-15 |
| 4 | false | medium | null |

### TC05 - Default list is newest first - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
curl -s "$B/todos" | ids
curl -s "$B/todos?sort=created" | ids
```

Expected:
- First: `HTTP 200`, array of 4 todos, each with 6 keys.
- `ids` prints `4,3,2,1` for both. (If two todos share the same `createdAt` ms, the tie-break is id descending, so the order is still `4,3,2,1`.)

### TC06 - sort=due: earliest first, nulls last - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos?sort=due"
curl -s "$B/todos?sort=due" | ids
```

Expected: `HTTP 200`. `ids` prints `3,2,4,1` (3 = 2026-06-15, 2 = 2027-01-01, then nulls 4 and 1 newest first).

### TC07 - done filter - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos?done=true"
curl -s "$B/todos?done=true" | ids
curl -s "$B/todos?done=false" | ids
```

Expected: `HTTP 200`. `done=true` prints `3`. `done=false` prints `4,2,1`. Every item in the `done=true` body has `"done":true`.

### TC08 - done filter + sort=due - high

```bash
curl -s -o /dev/null -w 'HTTP %{http_code}\n' "$B/todos?done=false&sort=due"
curl -s "$B/todos?done=false&sort=due" | ids
curl -s "$B/todos?sort=due&done=true" | ids
```

Expected: `HTTP 200`. `ids` prints `2,4,1`, then `3`.

### TC09 - PATCH priority and dueDate - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":"low","dueDate":"2026-12-31"}'
```

Expected: `HTTP 200`. Body `{"id":1,"title":"A","done":false,"priority":"low","dueDate":"2026-12-31","createdAt":"<same as TC01>"}`.

### TC10 - PATCH dueDate null clears it - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/2" -H 'Content-Type: application/json' -d '{"dueDate":null}'
curl -s "$B/todos?sort=due" | ids
```

Expected:
- PATCH: `HTTP 200`, `dueDate` null, `priority` still "high", `title` "B".
- `ids` prints `3,1,4,2` (dated: 3 = 2026-06-15, 1 = 2026-12-31; then nulls 4, 2 newest first).

### TC11 - Toggle twice - critical

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle"
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle"
```

Expected:
- First: `HTTP 200`, `done` true.
- Second: `HTTP 200`, `done` false.
- In both: `title` "A", `priority` "low", `dueDate` "2026-12-31", `createdAt` same as TC01.

### TC12 - Toggle ignores body - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle" -H 'Content-Type: application/json' -d '{bad'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle" -H 'Content-Type: application/json' -d '{"done":true,"title":"x","priority":"high"}'
```

Expected:
- First: `HTTP 200` (not `INVALID_JSON`), `done` true.
- Second: `HTTP 200`, `done` false (flipped, not set from the body). `title` still "A", `priority` still "low".

### TC13 - Filter that matches nothing - medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/3/toggle"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos?done=true"
curl -s "$B/todos?done=false" | ids
```

Expected:
- Toggle: `HTTP 200`, todo 3 `done` false.
- `done=true`: `HTTP 200`, body `[]`.
- `done=false` prints `4,3,2,1`.

### TC14 - Invalid priority values - high

```bash
for p in '"High"' '"urgent"' '""' 'null' '1' '" high"' '"MEDIUM"'; do
  printf '%-10s ' "$p"; curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"P\",\"priority\":$p}"
done
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":null}'
curl -s "$B/todos" | ids
```

Expected: every request `HTTP 400`, `VALIDATION_ERROR`. Final `ids` still `4,3,2,1` (nothing created).

### TC15 - dueDate calendar and format validation - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Leap","dueDate":"2028-02-29"}'
for d in '"2026-02-29"' '"2026-02-30"' '"2026-04-31"' '"2026-13-01"' '"2026-00-10"' '"2026-1-5"' '"20261231"' '"31-12-2026"' '"2026-12-31T10:00:00Z"' '""' '123' 'true' '{}'; do
  printf '%-24s ' "$d"; curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"D\",\"dueDate\":$d}"
done
```

Expected:
- `2028-02-29`: `HTTP 201`, `id` 5, `dueDate` "2028-02-29".
- Every loop line: `HTTP 400`, `VALIDATION_ERROR`. No todo created.

### TC16 - Past dates and century leap years - medium

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Past","dueDate":"2000-01-01"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Y2K leap","dueDate":"2000-02-29"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"No leap","dueDate":"1900-02-29"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"No leap","dueDate":"2100-02-29"}'
```

Expected:
- `2000-01-01`: `HTTP 201`, `id` 6 (past dates allowed).
- `2000-02-29`: `HTTP 201`, `id` 7.
- `1900-02-29` and `2100-02-29`: `HTTP 400`, `VALIDATION_ERROR`.

### TC17 - Invalid query values - high

```bash
for q in 'done=yes' 'done=1' 'done=TRUE' 'done=True' 'done=' 'done' 'sort=foo' 'sort=DUE' 'sort=' 'sort=id' 'done=true&done=false' 'sort=due&sort=due' 'done%5B%5D=true'; do
  printf '%-22s ' "$q"; curl -s -w ' HTTP %{http_code}\n' "$B/todos?$q"
done
```

Expected: every line `HTTP 400`, `VALIDATION_ERROR`. No line returns a todo array.

### TC18 - Unknown query params ignored - low

```bash
curl -s -o /dev/null -w 'HTTP %{http_code}\n' "$B/todos?page=2&order=asc&limit=1"
curl -s "$B/todos?page=2&order=asc&limit=1" | ids
```

Expected: `HTTP 200`. `ids` prints `7,6,5,4,3,2,1` (same as no params).

### TC19 - Invalid PATCH does not change data - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":"high","dueDate":"2026-02-30"}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"New","priority":"High"}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"id":9,"createdAt":"2000-01-01T00:00:00.000Z"}'
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
```

Expected:
- First three: `HTTP 400`, `VALIDATION_ERROR` (the third has no editable field).
- GET: `HTTP 200`, `{"id":1,"title":"A","done":false,"priority":"low","dueDate":"2026-12-31",...}`. No partial write from the failed requests.

### TC20 - Toggle with malformed or unknown id - high

```bash
for id in abc 0 01 -1 1.5; do
  printf '%-5s ' "$id"; curl -s -w ' HTTP %{http_code}\n' -X PATCH "$B/todos/$id/toggle"
done
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/abc/toggle" -H 'Content-Type: application/json' -d '{bad'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999/toggle"
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999/toggle" -H 'Content-Type: application/json' -d '{bad'
```

Expected:
- Loop lines and `abc` + junk body: `HTTP 400`, `INVALID_ID`.
- `999` (both): `HTTP 404`, `NOT_FOUND`.

### TC21 - Other methods on /toggle - medium

```bash
for m in GET POST PUT DELETE; do
  printf '%-7s ' "$m"; curl -s -w ' HTTP %{http_code}\n' -X "$m" "$B/todos/1/toggle"
done
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
```

Expected: all four `HTTP 404`, `NOT_FOUND`. GET `/todos/1` still `done` false (no method toggled it, DELETE did not delete it).

### TC22 - Round-1 regression subset - high

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/abc"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/999"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"   "}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"  R  "}'
curl -s -i -X DELETE "$B/todos/8"
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"R2"}'
curl -s -w '\nHTTP %{http_code}\n' "$B/foo"
```

Expected, in order:
1. `HTTP 400 INVALID_ID`
2. `HTTP 404 NOT_FOUND`
3. `HTTP 400 INVALID_JSON` (JSON body, not HTML)
4. `HTTP 400 VALIDATION_ERROR`
5. `HTTP 404 NOT_FOUND` (check order: 404 before body rules)
6. `HTTP 201`, `id` 8, `title` "R" (trimmed), 6 keys
7. `HTTP/1.1 204 No Content`, empty body
8. `HTTP 201`, `id` 9 (id 8 not reused)
9. `HTTP 404 NOT_FOUND`

## Security

### TC23 - Query-string injection and prototype keys - critical

```bash
curl -s -w ' HTTP %{http_code}\n' "$B/todos?done%5B%24ne%5D=x"
curl -s -w ' HTTP %{http_code}\n' "$B/todos?sort=due%27%3B%20DROP%20TABLE%20todos"
curl -s -w ' HTTP %{http_code}\n' "$B/todos?done=true%20OR%201=1"
curl -s -w ' HTTP %{http_code}\n' "$B/todos?sort%5B%5D=due"
curl -s "$B/todos?__proto__%5Bdone%5D=true" | ids
curl -s "$B/todos?constructor%5Bprototype%5D%5BisAdmin%5D=true" | ids
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"after"}'
```

Expected:
- First four: `HTTP 400`, `VALIDATION_ERROR`. No stack trace.
- `__proto__` and `constructor` params are ignored: both `ids` print `9,7,6,5,4,3,2,1` (full list, no filter applied, server did not crash).
- POST: `HTTP 201`, `id` 10, exactly 6 keys (no `isAdmin`).

### TC24 - Type confusion in priority / dueDate body - high

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","priority":{"toString":"high"}}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","priority":["high"]}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","dueDate":["2026-01-01"]}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","dueDate":{"$gt":""}}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","dueDate":20260101}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"dueDate":{"valueOf":1}}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"proto2","__proto__":{"priority":"low","dueDate":"2026-01-01"}}'
```

Expected:
- First six: `HTTP 400`, `VALIDATION_ERROR`.
- Last: `HTTP 201`, `id` 11, `priority` "medium", `dueDate` null (the `__proto__` object is not used).

---

## Phase B - fixture files

### TC25 - Round-1 data file loads; not rewritten until a write - critical

```bash
stop_server
node -e "require('fs').writeFileSync('data/qa/legacy.json', JSON.stringify({nextId:3,todos:[{id:1,title:'old one',done:false,createdAt:'2026-01-01T00:00:00.000Z'},{id:2,title:'old two',done:true,createdAt:'2026-01-02T00:00:00.000Z'}]},null,2))"
cp data/qa/legacy.json data/todos.json
start_server
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
curl -s "$B/todos" | ids
curl -s "$B/todos?done=true" | ids
cmp data/todos.json data/qa/legacy.json && echo FILE_UNCHANGED
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"new"}'
node -e "const d=JSON.parse(require('fs').readFileSync('data/todos.json','utf8'));console.log(d.nextId,d.todos.map(t=>[t.id,t.priority,t.dueDate].join(':')).join(','))"
```

Expected:
- Server starts with no error (check `/tmp/todo-server.log`).
- GET `/todos/1`: `HTTP 200`, `{"id":1,"title":"old one","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-01-01T00:00:00.000Z"}`.
- List `ids`: `2,1`. `done=true` `ids`: `2`.
- `cmp` prints `FILE_UNCHANGED` (no rewrite at startup or on reads).
- POST: `HTTP 201`, `id` 3 (continues from `nextId`).
- node prints `4 1:medium:,2:medium:,3:medium:` (`null` joins as empty) - the write saved defaults for the old todos too. To see it explicitly, the keys must exist: `node -e "const d=JSON.parse(require('fs').readFileSync('data/todos.json','utf8'));console.log(d.todos.every(t=>'priority' in t && 'dueDate' in t && t.dueDate===null))"` prints `true`.

### TC26 - sort=due with all nulls equals default - medium

Continues from TC25 (todos 1, 2, 3, all `dueDate` null).

```bash
curl -s "$B/todos" | ids
curl -s "$B/todos?sort=due" | ids
```

Expected: both print `3,2,1`.

### TC27 - Tie-breaks with equal createdAt - high

```bash
stop_server
node -e "const T1='2026-01-01T00:00:00.000Z',T0='2025-12-31T00:00:00.000Z';const t=(id,c,d)=>({id,title:'t'+id,done:false,priority:'medium',dueDate:d,createdAt:c});require('fs').writeFileSync('data/todos.json',JSON.stringify({nextId:6,todos:[t(1,T1,'2026-03-01'),t(2,T1,null),t(3,T1,'2026-03-01'),t(4,T0,'2026-02-01'),t(5,T0,null)]}))"
start_server
curl -s "$B/todos" | ids
curl -s "$B/todos?sort=due" | ids
curl -s "$B/todos?done=false&sort=due" | ids
```

Fixture:

| id | createdAt | dueDate |
|---|---|---|
| 1 | T1 (2026-01-01) | 2026-03-01 |
| 2 | T1 | null |
| 3 | T1 | 2026-03-01 |
| 4 | T0 (2025-12-31) | 2026-02-01 |
| 5 | T0 | null |

Expected:
- Default: `3,2,1,5,4` (createdAt desc; equal createdAt, id desc).
- `sort=due`: `4,3,1,2,5` (4 earliest due; 3 and 1 share due and createdAt, so id desc; then nulls 2 (T1) before 5 (T0)).
- `done=false&sort=due`: `4,3,1,2,5`.

Cleanup: `reset_store` (prints `[]`).

---

## Notes for the runner

- If a Phase A id is off, a failed case earlier created or skipped a todo. Note which case in the report; later id mismatches with otherwise correct behaviour are a knock-on effect, not separate bugs.
- Expected Phase A state before TC25: `curl -s "$B/todos" | ids` prints `11,10,9,7,6,5,4,3,2,1`.
