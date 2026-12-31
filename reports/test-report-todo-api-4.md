# Test Report: Todo API — Run 4 (base regression + round 2)

| Item | Value |
|---|---|
| Branch | `todo-api-fresh` |
| HEAD at run | `0b38e83` (0b38e83eb3825bf122fd10a960237293abd0d6d2), same before and after the run. Application code = `7077e72` (0b38e83 changes only the plan) |
| Plan | `tests/todo-api-test-plan.md` v4 (`0b38e83`, 103 cases, 32 P0) |
| Specs | `docs/spec-todo-api.md` + `docs/spec-todo-round-2.md` at `b285aa9` |
| Date | 2026-12-31, 10:13:04Z – 10:14:12Z (15:43:04 – 15:44:12 IST) |
| Executor | Test Execution Engineer_bot, Git Bash on Windows 11, Node v24.14.0, npm 11.9.0, curl 8.19.0 |
| Install / start | Plan section 1: `npm install`, `DATA_FILE=data/qa-todos.json npm start`, `http://localhost:3000`. App started on every start (13 starts, plus the TC-42 start that must fail). |

## Totals

| Ran | Passed | Failed | Inconclusive | Critical (P0) failed |
|---|---|---|---|---|
| 103 | 103 | 0 | 0 | 0 of 32 |

## Failed cases

None.

## Inconclusive cases

None.

## Passed cases

Match rules (plan section 3), checked by script on the raw log: 56 todo objects parsed — all `id` match UUID v4, all `createdAt` match ISO 8601 UTC, all have exactly the keys `id,title,done,priority,dueDate,createdAt`. Every response with a body has `Content-Type: application/json; charset=utf-8`.

### 4. Base (regression)

| ID | Pri | Actual | Note |
|---|---|---|---|
| TC-01 | P0 | 201 | `Buy milk`, `done:false`, `priority:"medium"`, `dueDate:null` |
| TC-02 | P1 | 201 | `Done task`, `done:true` |
| TC-03 | P1 | 201 | `Walk dog` |
| TC-04 | P0 | 201 | title 200 × `a` |
| TC-05 | P0 | 400 | VALIDATION_ERROR `title` |
| TC-06 | P1 | 201 | title 200 × `a` after trim |
| TC-07 | P0 | 400 | VALIDATION_ERROR `title` |
| TC-08 | P0 | 400 | VALIDATION_ERROR `title` |
| TC-09 | P1 | 400 | VALIDATION_ERROR `title` |
| TC-10 | P1 | 400 | VALIDATION_ERROR `title` |
| TC-11 | P1 | 400 | VALIDATION_ERROR `title` |
| TC-12 | P1 | 400 | VALIDATION_ERROR `done` |
| TC-13 | P1 | 400 | VALIDATION_ERROR `done` |
| TC-14 | P1 | 400 | VALIDATION_ERROR `title`, `done` |
| TC-15 | P0 | 400 | VALIDATION_ERROR `id`, `createdAt`; list has no `x` |
| TC-16 | P2 | 400 | VALIDATION_ERROR `foo` |
| TC-17 | P1 | 400 | VALIDATION_ERROR (`body`) |
| TC-18 | P0 | 400 | INVALID_JSON, JSON body |
| TC-19 | P1 | 400 | VALIDATION_ERROR (`title is required`) |
| TC-20 | P1 | — | printed `201`, `true`, `true`; title `Café ☕ 日本語 🚀` |
| TC-21 | P1 | 200 | `[]` |
| TC-22 | P0 | — | printed `second,first` |
| TC-23 | P0 | 200 | id = `$ID`, `Buy milk`, `done:false`, `medium`, `null` |
| TC-24 | P0 | 404 | NOT_FOUND |
| TC-25 | P1 | 404 | NOT_FOUND |
| TC-26 | P0 | 200 | `done:true`, `Buy milk`; id and createdAt equal TC-23 |
| TC-27 | P0 | 200 | `Buy oat milk`, `done:true` |
| TC-28 | P1 | 400 | message `at least one of title, done, priority, dueDate is required` |
| TC-29 | P1 | 400 | VALIDATION_ERROR `title`; follow-up title `Buy oat milk` |
| TC-30 | P0 | 400 | VALIDATION_ERROR `id`, `createdAt`; follow-up unchanged |
| TC-31 | P1 | 400 | VALIDATION_ERROR `done` |
| TC-32 | P1 | 404 | NOT_FOUND |
| TC-33 | P1 | 404 | NOT_FOUND |
| TC-34 | P1 | 400 | INVALID_JSON |
| TC-35 | P0 | 204 / 404 | empty body; then NOT_FOUND |
| TC-36 | P1 | 404 | NOT_FOUND |
| TC-37 | P2 | 404 | NOT_FOUND |
| TC-38 | P1 | 404 | NOT_FOUND JSON |
| TC-39 | P2 | 404 | NOT_FOUND; follow-up unchanged |
| TC-40 | P0 | 200 | `persist me` after restart: same id, createdAt, `high`, `2027-05-01` (object identical) |
| TC-41 | P1 | — | printed `1` |
| TC-42 | P0 | — | `Failed to start: data file … is not valid JSON …`; `exit=1`; file still `{not json` |
| TC-43 | P0 | — | `50`; after restart `50` |
| TC-44 | P1 | 200 | port 3100; restarted on 3000 |
| TC-45 | P0 | — | TC-17, 18, 34, 38, 48, 50, 93, 102 bodies: no `stack`, `.js:`, `F:\`, `node_modules` |
| TC-46 | P1 | 201 | `<script>alert(1)</script>` exact |
| TC-47 | P1 | 404 | NOT_FOUND; no `"dependencies"` |
| TC-48 | P1 | 400 / 201 | VALIDATION_ERROR `__proto__`; then `y`, `done:false` |
| TC-49 | P1 | 400 | VALIDATION_ERROR; no `x` created |
| TC-50 | P1 | 413 / 200 | PAYLOAD_TOO_LARGE; server still up |
| TC-51 | P1 | 201 | title 200 × 🚀 |
| TC-52 | P1 | 400 | VALIDATION_ERROR `title` |

### 5. Round 2

| ID | Pri | Actual | Note |
|---|---|---|---|
| TC-53 | P0 | 201 | `high`, `dueDate:null`, `done:false` |
| TC-54 | P1 | 201 | `low` |
| TC-55 | P0 | 400 | VALIDATION_ERROR `priority` |
| TC-56 | P1 | 400 | VALIDATION_ERROR `priority` |
| TC-57 | P2 | 400 | VALIDATION_ERROR `priority` |
| TC-58 | P1 | 400 | VALIDATION_ERROR `priority` |
| TC-59 | P2 | 400 | VALIDATION_ERROR `priority` |
| TC-60 | P0 | 200 | `low`, `p-high`, `done:false`, `dueDate:null` |
| TC-61 | P1 | 400 | VALIDATION_ERROR `priority`; follow-up still `low` |
| TC-62 | P0 | 201 | `2027-01-15`, `medium` |
| TC-63 | P1 | 201 | `dueDate:null` |
| TC-64 | P1 | 201 | `2020-01-01` |
| TC-65 | P0 | 400 | VALIDATION_ERROR `dueDate` |
| TC-66 | P1 | 400 | VALIDATION_ERROR `dueDate` |
| TC-67 | P1 | 400 | VALIDATION_ERROR `dueDate` |
| TC-68 | P1 | 400 | VALIDATION_ERROR `dueDate` |
| TC-69 | P1 | 201 | `2028-02-29` |
| TC-70 | P1 | 400 | VALIDATION_ERROR `dueDate` |
| TC-71 | P2 | 400 | VALIDATION_ERROR `dueDate` |
| TC-72 | P2 | 400 | VALIDATION_ERROR `dueDate` |
| TC-73 | P0 | 200 / 200 | `2027-06-30`; then `null`, title `d-null` |
| TC-74 | P1 | 400 | VALIDATION_ERROR `done`, `priority`, `dueDate` |
| TC-75 | P1 | 404 | NOT_FOUND |
| TC-76 | P0 | — | `D,C,B,A` |
| TC-77 | P1 | — | `D,C,B,A` |
| TC-78 | P0 | — | `D,C,A,B` |
| TC-79 | P0 | 200 | `D` |
| TC-80 | P0 | — | `C,B,A` |
| TC-81 | P1 | — | `C,A,B` |
| TC-82 | P1 | 400 | VALIDATION_ERROR `done` |
| TC-83 | P2 | 400 | VALIDATION_ERROR `done` |
| TC-84 | P2 | 400 | VALIDATION_ERROR `done` |
| TC-85 | P1 | 400 | VALIDATION_ERROR `sort` |
| TC-86 | P2 | 400 | VALIDATION_ERROR `sort` |
| TC-87 | P1 | 400 | VALIDATION_ERROR `done`, `sort` |
| TC-88 | P1 | 400 | VALIDATION_ERROR `done` |
| TC-89 | P2 | 200 | `D,C,B,A` |
| TC-90 | P0 | 200 | `B`, `done:true`, `medium`, `null`, id = `$T` |
| TC-91 | P0 | 200 | `done:false` |
| TC-92 | P1 | 200 | `done:true`, title `B` (body ignored) |
| TC-93 | P1 | 400 | INVALID_JSON; follow-up `done:true` |
| TC-94 | P0 | 404 | NOT_FOUND |
| TC-95 | P2 | 404 | NOT_FOUND |
| TC-96 | P2 | 404 | NOT_FOUND; `done` still `true` |
| TC-97 | P1 | 200 | after restart `done:true` |
| TC-98 | P0 | 200 | `old two,old one`; 6 keys, `medium`, `null`; ids and createdAt equal fixture |
| TC-99 | P1 | — | printed `same` |
| TC-100 | P1 | 200 | `old one edited`, `medium`, `null`; node printed `true` |
| TC-101 | P1 | 200 | titles `new due,old two,old one edited`; toggle `done:false` |
| TC-102 | P1 | 400 / 400 | VALIDATION_ERROR `done`; VALIDATION_ERROR `sort`; server then `200` |
| TC-103 | P2 | 400 | VALIDATION_ERROR `dueDate` |

## Execution notes

- Commands ran verbatim from the plan in one Git Bash script; raw output kept by the executor (`run4/raw.log`, 1200 lines).
- "Stop" (Ctrl+C) = `taskkill /F /T` on the process listening on the port.
- Clean store at the start of 4.1, 4.5, 4.6, 5.1 and 5.3 (setup), and in TC-21/41/43 as written. No reset between 4.2–4.4 (they use `ID` from TC-23), 5.1–5.2, or 5.3–5.4 (5.4 uses the 5.3 data). 5.5 starts from the fixture copy as written.
- Observation-only additions, no change to what is sent: TC-100 PATCH got `-w '\nHTTP=%{http_code}\n'` to record the status; TC-89 first command piped to `head -1` (status line); TC-102 added one `GET /todos` status check for "server still up"; TC-42 wrapped in `timeout 20` (did not fire, server exited by itself).
- `npm install` marks `package-lock.json` as modified (line endings only). Not committed.
