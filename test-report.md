# Test Report — todo-enhancements   Branch: feature/todo-enhancements · 2026-12-30 15:53 IST

Summary: Total 27 · Passed 27 · Failed 0 · Inconclusive 0

- Plan commit: 24fc3cd · Code under test: 28f0d89 · Runner: Test Execution Engineer · Git Bash on Windows 11, Node v24.14.0, curl 8.19.0
- Prerequisites: `npm install` OK, Helpers block loaded, one `reset_store` printed `[]`. Cases run in order TC01 → TC27 in one shell session.
- Phase A final state (Notes for the runner): `11,10,9,7,6,5,4,3,2,1` — matches the plan.
- Every todo in every list response has exactly the 6 keys `id,title,done,priority,dueDate,createdAt`.

| ID | Title | Priority | Status |
|---|---|---|---|
| TC01 | Create with defaults | critical | PASS |
| TC02 | Create with priority and dueDate | critical | PASS |
| TC03 | Create with low priority, done=true | high | PASS |
| TC04 | Create with explicit dueDate null | medium | PASS |
| TC05 | Default list is newest first | critical | PASS |
| TC06 | sort=due: earliest first, nulls last | critical | PASS |
| TC07 | done filter | critical | PASS |
| TC08 | done filter + sort=due | high | PASS |
| TC09 | PATCH priority and dueDate | high | PASS |
| TC10 | PATCH dueDate null clears it | high | PASS |
| TC11 | Toggle twice | critical | PASS |
| TC12 | Toggle ignores body | high | PASS |
| TC13 | Filter that matches nothing | medium | PASS |
| TC14 | Invalid priority values | high | PASS |
| TC15 | dueDate calendar and format validation | high | PASS |
| TC16 | Past dates and century leap years | medium | PASS |
| TC17 | Invalid query values | high | PASS |
| TC18 | Unknown query params ignored | low | PASS |
| TC19 | Invalid PATCH does not change data | high | PASS |
| TC20 | Toggle with malformed or unknown id | high | PASS |
| TC21 | Other methods on /toggle | medium | PASS |
| TC22 | Round-1 regression subset | high | PASS |
| TC23 | Query-string injection and prototype keys | critical | PASS |
| TC24 | Type confusion in priority / dueDate body | high | PASS |
| TC25 | Round-1 data file loads; not rewritten until a write | critical | PASS |
| TC26 | sort=due with all nulls equals default | medium | PASS |
| TC27 | Tie-breaks with equal createdAt | high | PASS |

---

## TC01 — Create with defaults · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"A"}'
```

**Expected:**

Expected: `HTTP 201`. Body `{"id":1,"title":"A","done":false,"priority":"medium","dueDate":null,"createdAt":"<ISO UTC>"}`. Exactly 6 keys; `dueDate` key is present with `null`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"A"}'
{"id":1,"title":"A","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:08.451Z"}
HTTP 201
```

## TC02 — Create with priority and dueDate · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"B","priority":"high","dueDate":"2027-01-01"}'
```

**Expected:**

Expected: `HTTP 201`. Body `{"id":2,"title":"B","done":false,"priority":"high","dueDate":"2027-01-01","createdAt":"<ISO UTC>"}`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"B","priority":"high","dueDate":"2027-01-01"}'
{"id":2,"title":"B","done":false,"priority":"high","dueDate":"2027-01-01","createdAt":"2026-12-30T10:22:08.520Z"}
HTTP 201
```

## TC03 — Create with low priority, done=true · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"C","priority":"low","dueDate":"2026-06-15","done":true}'
```

**Expected:**

Expected: `HTTP 201`. `id` 3, `done` true, `priority` "low", `dueDate` "2026-06-15".

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"C","priority":"low","dueDate":"2026-06-15","done":true}'
{"id":3,"title":"C","done":true,"priority":"low","dueDate":"2026-06-15","createdAt":"2026-12-30T10:22:08.585Z"}
HTTP 201
```

## TC04 — Create with explicit dueDate null · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"D","dueDate":null}'
```

**Expected:**

Expected: `HTTP 201`. `id` 4, `priority` "medium", `dueDate` null.

State now:

| id | done | priority | dueDate |
|---|---|---|---|
| 1 | false | medium | null |
| 2 | false | high | 2027-01-01 |
| 3 | true | low | 2026-06-15 |
| 4 | false | medium | null |

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"D","dueDate":null}'
{"id":4,"title":"D","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:08.649Z"}
HTTP 201
```

## TC05 — Default list is newest first · critical

**Status:** PASS

**Notes:** Every todo in the full body has exactly 6 keys (checked across all list responses in the log).

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
curl -s "$B/todos" | ids
curl -s "$B/todos?sort=created" | ids
```

**Expected:**

Expected:
- First: `HTTP 200`, array of 4 todos, each with 6 keys.
- `ids` prints `4,3,2,1` for both. (If two todos share the same `createdAt` ms, the tie-break is id descending, so the order is still `4,3,2,1`.)

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/todos"
[{"id":4,"title":"D","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:08.649Z"},{"id":3,"title":"C","done":true,"priority":"low","dueDate":"2026-06-15","createdAt":"2026-12-30T10:22:08.585Z"},{"id":2,"title":"B","done":false,"priority":"high","dueDate":"2027-01-01","createdAt":"2026-12-30T10:22:08.520Z"},{"id":1,"title":"A","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:08.451Z"}]
HTTP 200
curl -s "$B/todos" | ids
4,3,2,1
curl -s "$B/todos?sort=created" | ids
4,3,2,1
```

## TC06 — sort=due: earliest first, nulls last · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos?sort=due"
curl -s "$B/todos?sort=due" | ids
```

**Expected:**

Expected: `HTTP 200`. `ids` prints `3,2,4,1` (3 = 2026-06-15, 2 = 2027-01-01, then nulls 4 and 1 newest first).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/todos?sort=due"
[{"id":3,"title":"C","done":true,"priority":"low","dueDate":"2026-06-15","createdAt":"2026-12-30T10:22:08.585Z"},{"id":2,"title":"B","done":false,"priority":"high","dueDate":"2027-01-01","createdAt":"2026-12-30T10:22:08.520Z"},{"id":4,"title":"D","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:08.649Z"},{"id":1,"title":"A","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:08.451Z"}]
HTTP 200
curl -s "$B/todos?sort=due" | ids
3,2,4,1
```

## TC07 — done filter · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' "$B/todos?done=true"
curl -s "$B/todos?done=true" | ids
curl -s "$B/todos?done=false" | ids
```

**Expected:**

Expected: `HTTP 200`. `done=true` prints `3`. `done=false` prints `4,2,1`. Every item in the `done=true` body has `"done":true`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/todos?done=true"
[{"id":3,"title":"C","done":true,"priority":"low","dueDate":"2026-06-15","createdAt":"2026-12-30T10:22:08.585Z"}]
HTTP 200
curl -s "$B/todos?done=true" | ids
3
curl -s "$B/todos?done=false" | ids
4,2,1
```

## TC08 — done filter + sort=due · high

**Status:** PASS

**Command:**

```bash
curl -s -o /dev/null -w 'HTTP %{http_code}\n' "$B/todos?done=false&sort=due"
curl -s "$B/todos?done=false&sort=due" | ids
curl -s "$B/todos?sort=due&done=true" | ids
```

**Expected:**

Expected: `HTTP 200`. `ids` prints `2,4,1`, then `3`.

**Actual:**

```text
curl -s -o /dev/null -w 'HTTP %{http_code}\n' "$B/todos?done=false&sort=due"
HTTP 200
curl -s "$B/todos?done=false&sort=due" | ids
2,4,1
curl -s "$B/todos?sort=due&done=true" | ids
3
```

## TC09 — PATCH priority and dueDate · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":"low","dueDate":"2026-12-31"}'
```

**Expected:**

Expected: `HTTP 200`. Body `{"id":1,"title":"A","done":false,"priority":"low","dueDate":"2026-12-31","createdAt":"<same as TC01>"}`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":"low","dueDate":"2026-12-31"}'
{"id":1,"title":"A","done":false,"priority":"low","dueDate":"2026-12-31","createdAt":"2026-12-30T10:22:08.451Z"}
HTTP 200
```

## TC10 — PATCH dueDate null clears it · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/2" -H 'Content-Type: application/json' -d '{"dueDate":null}'
curl -s "$B/todos?sort=due" | ids
```

**Expected:**

Expected:
- PATCH: `HTTP 200`, `dueDate` null, `priority` still "high", `title` "B".
- `ids` prints `3,1,4,2` (dated: 3 = 2026-06-15, 1 = 2026-12-31; then nulls 4, 2 newest first).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/2" -H 'Content-Type: application/json' -d '{"dueDate":null}'
{"id":2,"title":"B","done":false,"priority":"high","dueDate":null,"createdAt":"2026-12-30T10:22:08.520Z"}
HTTP 200
curl -s "$B/todos?sort=due" | ids
3,1,4,2
```

## TC11 — Toggle twice · critical

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle"
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle"
```

**Expected:**

Expected:
- First: `HTTP 200`, `done` true.
- Second: `HTTP 200`, `done` false.
- In both: `title` "A", `priority` "low", `dueDate` "2026-12-31", `createdAt` same as TC01.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle"
{"id":1,"title":"A","done":true,"priority":"low","dueDate":"2026-12-31","createdAt":"2026-12-30T10:22:08.451Z"}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle"
{"id":1,"title":"A","done":false,"priority":"low","dueDate":"2026-12-31","createdAt":"2026-12-30T10:22:08.451Z"}
HTTP 200
```

## TC12 — Toggle ignores body · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle" -H 'Content-Type: application/json' -d '{bad'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle" -H 'Content-Type: application/json' -d '{"done":true,"title":"x","priority":"high"}'
```

**Expected:**

Expected:
- First: `HTTP 200` (not `INVALID_JSON`), `done` true.
- Second: `HTTP 200`, `done` false (flipped, not set from the body). `title` still "A", `priority` still "low".

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle" -H 'Content-Type: application/json' -d '{bad'
{"id":1,"title":"A","done":true,"priority":"low","dueDate":"2026-12-31","createdAt":"2026-12-30T10:22:08.451Z"}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1/toggle" -H 'Content-Type: application/json' -d '{"done":true,"title":"x","priority":"high"}'
{"id":1,"title":"A","done":false,"priority":"low","dueDate":"2026-12-31","createdAt":"2026-12-30T10:22:08.451Z"}
HTTP 200
```

## TC13 — Filter that matches nothing · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/3/toggle"
curl -s -w '\nHTTP %{http_code}\n' "$B/todos?done=true"
curl -s "$B/todos?done=false" | ids
```

**Expected:**

Expected:
- Toggle: `HTTP 200`, todo 3 `done` false.
- `done=true`: `HTTP 200`, body `[]`.
- `done=false` prints `4,3,2,1`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/3/toggle"
{"id":3,"title":"C","done":false,"priority":"low","dueDate":"2026-06-15","createdAt":"2026-12-30T10:22:08.585Z"}
HTTP 200
curl -s -w '\nHTTP %{http_code}\n' "$B/todos?done=true"
[]
HTTP 200
curl -s "$B/todos?done=false" | ids
4,3,2,1
```

## TC14 — Invalid priority values · high

**Status:** PASS

**Command:**

```bash
for p in '"High"' '"urgent"' '""' 'null' '1' '" high"' '"MEDIUM"'; do
  printf '%-10s ' "$p"; curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"P\",\"priority\":$p}"
done
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":null}'
curl -s "$B/todos" | ids
```

**Expected:**

Expected: every request `HTTP 400`, `VALIDATION_ERROR`. Final `ids` still `4,3,2,1` (nothing created).

**Actual:**

```text
for p in '"High"' '"urgent"' '""' 'null' '1' '" high"' '"MEDIUM"'; do
  printf '%-10s ' "$p"; curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"P\",\"priority\":$p}"
done
"High"     {"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}} HTTP 400
"urgent"   {"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}} HTTP 400
""         {"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}} HTTP 400
null       {"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}} HTTP 400
1          {"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}} HTTP 400
" high"    {"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}} HTTP 400
"MEDIUM"   {"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}} HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":null}'
{"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}}
HTTP 400
curl -s "$B/todos" | ids
4,3,2,1
```

## TC15 — dueDate calendar and format validation · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Leap","dueDate":"2028-02-29"}'
for d in '"2026-02-29"' '"2026-02-30"' '"2026-04-31"' '"2026-13-01"' '"2026-00-10"' '"2026-1-5"' '"20261231"' '"31-12-2026"' '"2026-12-31T10:00:00Z"' '""' '123' 'true' '{}'; do
  printf '%-24s ' "$d"; curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"D\",\"dueDate\":$d}"
done
```

**Expected:**

Expected:
- `2028-02-29`: `HTTP 201`, `id` 5, `dueDate` "2028-02-29".
- Every loop line: `HTTP 400`, `VALIDATION_ERROR`. No todo created.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Leap","dueDate":"2028-02-29"}'
{"id":5,"title":"Leap","done":false,"priority":"medium","dueDate":"2028-02-29","createdAt":"2026-12-30T10:22:11.220Z"}
HTTP 201
for d in '"2026-02-29"' '"2026-02-30"' '"2026-04-31"' '"2026-13-01"' '"2026-00-10"' '"2026-1-5"' '"20261231"' '"31-12-2026"' '"2026-12-31T10:00:00Z"' '""' '123' 'true' '{}'; do
  printf '%-24s ' "$d"; curl -s -w ' HTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d "{\"title\":\"D\",\"dueDate\":$d}"
done
"2026-02-29"             {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
"2026-02-30"             {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
"2026-04-31"             {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
"2026-13-01"             {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
"2026-00-10"             {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
"2026-1-5"               {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
"20261231"               {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
"31-12-2026"             {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
"2026-12-31T10:00:00Z"   {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
""                       {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
123                      {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
true                     {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
{}                       {"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}} HTTP 400
```

## TC16 — Past dates and century leap years · medium

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Past","dueDate":"2000-01-01"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Y2K leap","dueDate":"2000-02-29"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"No leap","dueDate":"1900-02-29"}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"No leap","dueDate":"2100-02-29"}'
```

**Expected:**

Expected:
- `2000-01-01`: `HTTP 201`, `id` 6 (past dates allowed).
- `2000-02-29`: `HTTP 201`, `id` 7.
- `1900-02-29` and `2100-02-29`: `HTTP 400`, `VALIDATION_ERROR`.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Past","dueDate":"2000-01-01"}'
{"id":6,"title":"Past","done":false,"priority":"medium","dueDate":"2000-01-01","createdAt":"2026-12-30T10:22:11.940Z"}
HTTP 201
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"Y2K leap","dueDate":"2000-02-29"}'
{"id":7,"title":"Y2K leap","done":false,"priority":"medium","dueDate":"2000-02-29","createdAt":"2026-12-30T10:22:11.991Z"}
HTTP 201
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"No leap","dueDate":"1900-02-29"}'
{"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"No leap","dueDate":"2100-02-29"}'
{"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}}
HTTP 400
```

## TC17 — Invalid query values · high

**Status:** PASS

**Command:**

```bash
for q in 'done=yes' 'done=1' 'done=TRUE' 'done=True' 'done=' 'done' 'sort=foo' 'sort=DUE' 'sort=' 'sort=id' 'done=true&done=false' 'sort=due&sort=due' 'done%5B%5D=true'; do
  printf '%-22s ' "$q"; curl -s -w ' HTTP %{http_code}\n' "$B/todos?$q"
done
```

**Expected:**

Expected: every line `HTTP 400`, `VALIDATION_ERROR`. No line returns a todo array.

**Actual:**

```text
for q in 'done=yes' 'done=1' 'done=TRUE' 'done=True' 'done=' 'done' 'sort=foo' 'sort=DUE' 'sort=' 'sort=id' 'done=true&done=false' 'sort=due&sort=due' 'done%5B%5D=true'; do
  printf '%-22s ' "$q"; curl -s -w ' HTTP %{http_code}\n' "$B/todos?$q"
done
done=yes               {"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
done=1                 {"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
done=TRUE              {"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
done=True              {"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
done=                  {"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
done                   {"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
sort=foo               {"error":{"code":"VALIDATION_ERROR","message":"sort must be one of created, due"}} HTTP 400
sort=DUE               {"error":{"code":"VALIDATION_ERROR","message":"sort must be one of created, due"}} HTTP 400
sort=                  {"error":{"code":"VALIDATION_ERROR","message":"sort must be one of created, due"}} HTTP 400
sort=id                {"error":{"code":"VALIDATION_ERROR","message":"sort must be one of created, due"}} HTTP 400
done=true&done=false   {"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
sort=due&sort=due      {"error":{"code":"VALIDATION_ERROR","message":"sort must be one of created, due"}} HTTP 400
done%5B%5D=true        {"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
```

## TC18 — Unknown query params ignored · low

**Status:** PASS

**Command:**

```bash
curl -s -o /dev/null -w 'HTTP %{http_code}\n' "$B/todos?page=2&order=asc&limit=1"
curl -s "$B/todos?page=2&order=asc&limit=1" | ids
```

**Expected:**

Expected: `HTTP 200`. `ids` prints `7,6,5,4,3,2,1` (same as no params).

**Actual:**

```text
curl -s -o /dev/null -w 'HTTP %{http_code}\n' "$B/todos?page=2&order=asc&limit=1"
HTTP 200
curl -s "$B/todos?page=2&order=asc&limit=1" | ids
7,6,5,4,3,2,1
```

## TC19 — Invalid PATCH does not change data · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":"high","dueDate":"2026-02-30"}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"New","priority":"High"}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"id":9,"createdAt":"2000-01-01T00:00:00.000Z"}'
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
```

**Expected:**

Expected:
- First three: `HTTP 400`, `VALIDATION_ERROR` (the third has no editable field).
- GET: `HTTP 200`, `{"id":1,"title":"A","done":false,"priority":"low","dueDate":"2026-12-31",...}`. No partial write from the failed requests.

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"priority":"high","dueDate":"2026-02-30"}'
{"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"title":"New","priority":"High"}'
{"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"id":9,"createdAt":"2000-01-01T00:00:00.000Z"}'
{"error":{"code":"VALIDATION_ERROR","message":"body must include title, done, priority or dueDate"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
{"id":1,"title":"A","done":false,"priority":"low","dueDate":"2026-12-31","createdAt":"2026-12-30T10:22:08.451Z"}
HTTP 200
```

## TC20 — Toggle with malformed or unknown id · high

**Status:** PASS

**Command:**

```bash
for id in abc 0 01 -1 1.5; do
  printf '%-5s ' "$id"; curl -s -w ' HTTP %{http_code}\n' -X PATCH "$B/todos/$id/toggle"
done
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/abc/toggle" -H 'Content-Type: application/json' -d '{bad'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999/toggle"
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999/toggle" -H 'Content-Type: application/json' -d '{bad'
```

**Expected:**

Expected:
- Loop lines and `abc` + junk body: `HTTP 400`, `INVALID_ID`.
- `999` (both): `HTTP 404`, `NOT_FOUND`.

**Actual:**

```text
for id in abc 0 01 -1 1.5; do
  printf '%-5s ' "$id"; curl -s -w ' HTTP %{http_code}\n' -X PATCH "$B/todos/$id/toggle"
done
abc   {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
0     {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
01    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
-1    {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
1.5   {"error":{"code":"INVALID_ID","message":"id must be a positive integer"}} HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/abc/toggle" -H 'Content-Type: application/json' -d '{bad'
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999/toggle"
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999/toggle" -H 'Content-Type: application/json' -d '{bad'
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
```

## TC21 — Other methods on /toggle · medium

**Status:** PASS

**Command:**

```bash
for m in GET POST PUT DELETE; do
  printf '%-7s ' "$m"; curl -s -w ' HTTP %{http_code}\n' -X "$m" "$B/todos/1/toggle"
done
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
```

**Expected:**

Expected: all four `HTTP 404`, `NOT_FOUND`. GET `/todos/1` still `done` false (no method toggled it, DELETE did not delete it).

**Actual:**

```text
for m in GET POST PUT DELETE; do
  printf '%-7s ' "$m"; curl -s -w ' HTTP %{http_code}\n' -X "$m" "$B/todos/1/toggle"
done
GET     {"error":{"code":"NOT_FOUND","message":"Route GET /todos/1/toggle not found"}} HTTP 404
POST    {"error":{"code":"NOT_FOUND","message":"Route POST /todos/1/toggle not found"}} HTTP 404
PUT     {"error":{"code":"NOT_FOUND","message":"Route PUT /todos/1/toggle not found"}} HTTP 404
DELETE  {"error":{"code":"NOT_FOUND","message":"Route DELETE /todos/1/toggle not found"}} HTTP 404
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
{"id":1,"title":"A","done":false,"priority":"low","dueDate":"2026-12-31","createdAt":"2026-12-30T10:22:08.451Z"}
HTTP 200
```

## TC22 — Round-1 regression subset · high

**Status:** PASS

**Command:**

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

**Expected:**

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

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/abc"
{"error":{"code":"INVALID_ID","message":"id must be a positive integer"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/999"
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":'
{"error":{"code":"INVALID_JSON","message":"request body is not valid JSON"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"   "}'
{"error":{"code":"VALIDATION_ERROR","message":"title must be 1-200 characters"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/999" -H 'Content-Type: application/json' -d '{}'
{"error":{"code":"NOT_FOUND","message":"todo 999 not found"}}
HTTP 404
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"  R  "}'
{"id":8,"title":"R","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:14.414Z"}
HTTP 201
curl -s -i -X DELETE "$B/todos/8"
HTTP/1.1 204 No Content
X-Powered-By: Express
Date: Wed, 30 Dec 2026 10:22:14 GMT
Connection: keep-alive
Keep-Alive: timeout=5

curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"R2"}'
{"id":9,"title":"R2","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:14.537Z"}
HTTP 201
curl -s -w '\nHTTP %{http_code}\n' "$B/foo"
{"error":{"code":"NOT_FOUND","message":"Route GET /foo not found"}}
HTTP 404
```

## TC23 — Query-string injection and prototype keys · critical

**Status:** PASS

**Command:**

```bash
curl -s -w ' HTTP %{http_code}\n' "$B/todos?done%5B%24ne%5D=x"
curl -s -w ' HTTP %{http_code}\n' "$B/todos?sort=due%27%3B%20DROP%20TABLE%20todos"
curl -s -w ' HTTP %{http_code}\n' "$B/todos?done=true%20OR%201=1"
curl -s -w ' HTTP %{http_code}\n' "$B/todos?sort%5B%5D=due"
curl -s "$B/todos?__proto__%5Bdone%5D=true" | ids
curl -s "$B/todos?constructor%5Bprototype%5D%5BisAdmin%5D=true" | ids
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"after"}'
```

**Expected:**

Expected:
- First four: `HTTP 400`, `VALIDATION_ERROR`. No stack trace.
- `__proto__` and `constructor` params are ignored: both `ids` print `9,7,6,5,4,3,2,1` (full list, no filter applied, server did not crash).
- POST: `HTTP 201`, `id` 10, exactly 6 keys (no `isAdmin`).

**Actual:**

```text
curl -s -w ' HTTP %{http_code}\n' "$B/todos?done%5B%24ne%5D=x"
{"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
curl -s -w ' HTTP %{http_code}\n' "$B/todos?sort=due%27%3B%20DROP%20TABLE%20todos"
{"error":{"code":"VALIDATION_ERROR","message":"sort must be one of created, due"}} HTTP 400
curl -s -w ' HTTP %{http_code}\n' "$B/todos?done=true%20OR%201=1"
{"error":{"code":"VALIDATION_ERROR","message":"done must be one of true, false"}} HTTP 400
curl -s -w ' HTTP %{http_code}\n' "$B/todos?sort%5B%5D=due"
{"error":{"code":"VALIDATION_ERROR","message":"sort must be one of created, due"}} HTTP 400
curl -s "$B/todos?__proto__%5Bdone%5D=true" | ids
9,7,6,5,4,3,2,1
curl -s "$B/todos?constructor%5Bprototype%5D%5BisAdmin%5D=true" | ids
9,7,6,5,4,3,2,1
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"after"}'
{"id":10,"title":"after","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:15.149Z"}
HTTP 201
```

## TC24 — Type confusion in priority / dueDate body · high

**Status:** PASS

**Command:**

```bash
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","priority":{"toString":"high"}}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","priority":["high"]}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","dueDate":["2026-01-01"]}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","dueDate":{"$gt":""}}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","dueDate":20260101}'
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"dueDate":{"valueOf":1}}'
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"proto2","__proto__":{"priority":"low","dueDate":"2026-01-01"}}'
```

**Expected:**

Expected:
- First six: `HTTP 400`, `VALIDATION_ERROR`.
- Last: `HTTP 201`, `id` 11, `priority` "medium", `dueDate` null (the `__proto__` object is not used).

**Actual:**

```text
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","priority":{"toString":"high"}}'
{"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","priority":["high"]}'
{"error":{"code":"VALIDATION_ERROR","message":"priority must be one of low, medium, high"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","dueDate":["2026-01-01"]}'
{"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","dueDate":{"$gt":""}}'
{"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"x","dueDate":20260101}'
{"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X PATCH "$B/todos/1" -H 'Content-Type: application/json' -d '{"dueDate":{"valueOf":1}}'
{"error":{"code":"VALIDATION_ERROR","message":"dueDate must be a valid YYYY-MM-DD date or null"}}
HTTP 400
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"proto2","__proto__":{"priority":"low","dueDate":"2026-01-01"}}'
{"id":11,"title":"proto2","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:15.520Z"}
HTTP 201
```

### Phase A final state (from "Notes for the runner")

**Command:** `curl -s "$B/todos" | ids`

**Expected:** `11,10,9,7,6,5,4,3,2,1`

**Actual:**

```text
curl -s "$B/todos" | ids
11,10,9,7,6,5,4,3,2,1
```

## TC25 — Round-1 data file loads; not rewritten until a write · critical

**Status:** PASS

**Notes:** Expected also asks to check /tmp/todo-server.log and to run the `every(...)` key check. Both were run right after the case and are in Actual under "extra checks from Expected".

**Command:**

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

**Expected:**

Expected:
- Server starts with no error (check `/tmp/todo-server.log`).
- GET `/todos/1`: `HTTP 200`, `{"id":1,"title":"old one","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-01-01T00:00:00.000Z"}`.
- List `ids`: `2,1`. `done=true` `ids`: `2`.
- `cmp` prints `FILE_UNCHANGED` (no rewrite at startup or on reads).
- POST: `HTTP 201`, `id` 3 (continues from `nextId`).
- node prints `4 1:medium:,2:medium:,3:medium:` (`null` joins as empty) - the write saved defaults for the old todos too. To see it explicitly, the keys must exist: `node -e "const d=JSON.parse(require('fs').readFileSync('data/todos.json','utf8'));console.log(d.todos.every(t=>'priority' in t && 'dueDate' in t && t.dueDate===null))"` prints `true`.

**Actual:**

```text
stop_server
node -e "require('fs').writeFileSync('data/qa/legacy.json', JSON.stringify({nextId:3,todos:[{id:1,title:'old one',done:false,createdAt:'2026-01-01T00:00:00.000Z'},{id:2,title:'old two',done:true,createdAt:'2026-01-02T00:00:00.000Z'}]},null,2))"
cp data/qa/legacy.json data/todos.json
start_server
curl -s -w '\nHTTP %{http_code}\n' "$B/todos/1"
{"id":1,"title":"old one","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-01-01T00:00:00.000Z"}
HTTP 200
curl -s "$B/todos" | ids
2,1
curl -s "$B/todos?done=true" | ids
2
cmp data/todos.json data/qa/legacy.json && echo FILE_UNCHANGED
FILE_UNCHANGED
curl -s -w '\nHTTP %{http_code}\n' -X POST "$B/todos" -H 'Content-Type: application/json' -d '{"title":"new"}'
{"id":3,"title":"new","done":false,"priority":"medium","dueDate":null,"createdAt":"2026-12-30T10:22:19.851Z"}
HTTP 201
node -e "const d=JSON.parse(require('fs').readFileSync('data/todos.json','utf8'));console.log(d.nextId,d.todos.map(t=>[t.id,t.priority,t.dueDate].join(':')).join(','))"
4 1:medium:,2:medium:,3:medium:
echo "--- extra checks from Expected"
--- extra checks from Expected
cat /tmp/todo-server.log

> todo-api@1.0.0 start
> node src/server.js

Todo API listening on http://localhost:3000 (data: F:\Solo_development\data\todos.json)
node -e "const d=JSON.parse(require('fs').readFileSync('data/todos.json','utf8'));console.log(d.todos.every(t=>'priority' in t && 'dueDate' in t && t.dueDate===null))"
true
```

## TC26 — sort=due with all nulls equals default · medium

**Status:** PASS

**Command:**

```bash
curl -s "$B/todos" | ids
curl -s "$B/todos?sort=due" | ids
```

**Expected:**

Expected: both print `3,2,1`.

**Actual:**

```text
curl -s "$B/todos" | ids
3,2,1
curl -s "$B/todos?sort=due" | ids
3,2,1
```

## TC27 — Tie-breaks with equal createdAt · high

**Status:** PASS

**Notes:** Cleanup `reset_store` from the plan ran after the case and printed `[]` (in Actual).

**Command:**

```bash
stop_server
node -e "const T1='2026-01-01T00:00:00.000Z',T0='2025-12-31T00:00:00.000Z';const t=(id,c,d)=>({id,title:'t'+id,done:false,priority:'medium',dueDate:d,createdAt:c});require('fs').writeFileSync('data/todos.json',JSON.stringify({nextId:6,todos:[t(1,T1,'2026-03-01'),t(2,T1,null),t(3,T1,'2026-03-01'),t(4,T0,'2026-02-01'),t(5,T0,null)]}))"
start_server
curl -s "$B/todos" | ids
curl -s "$B/todos?sort=due" | ids
curl -s "$B/todos?done=false&sort=due" | ids
```

**Expected:**

Expected:
- Default: `3,2,1,5,4` (createdAt desc; equal createdAt, id desc).
- `sort=due`: `4,3,1,2,5` (4 earliest due; 3 and 1 share due and createdAt, so id desc; then nulls 2 (T1) before 5 (T0)).
- `done=false&sort=due`: `4,3,1,2,5`.

Cleanup: `reset_store` (prints `[]`).

**Actual:**

```text
stop_server
node -e "const T1='2026-01-01T00:00:00.000Z',T0='2025-12-31T00:00:00.000Z';const t=(id,c,d)=>({id,title:'t'+id,done:false,priority:'medium',dueDate:d,createdAt:c});require('fs').writeFileSync('data/todos.json',JSON.stringify({nextId:6,todos:[t(1,T1,'2026-03-01'),t(2,T1,null),t(3,T1,'2026-03-01'),t(4,T0,'2026-02-01'),t(5,T0,null)]}))"
start_server
curl -s "$B/todos" | ids
3,2,1,5,4
curl -s "$B/todos?sort=due" | ids
4,3,1,2,5
curl -s "$B/todos?done=false&sort=due" | ids
4,3,1,2,5
echo "--- cleanup (from plan)"
--- cleanup (from plan)
reset_store
[]
```
