# Test Report: Todo API — Run 2

| Item | Value |
|---|---|
| Branch | `todo-api-fresh` |
| Commit tested | `e35f2dc` (e35f2dc63863d3c2d6446bb4c842d072956eeedd) — same HEAD before and after the run; no source changes in the working tree |
| Plan | `tests/todo-api-test-plan.md` v2 (`0e26637`, 52 cases) |
| Spec | `docs/spec-todo-api.md` at `03d87b6` |
| Date | 2026-12-31, 09:54:53Z – 09:55:41Z (15:24:53 – 15:25:41 IST) |
| Executor | Test Execution Engineer_bot, Git Bash on Windows 11, Node v24.14.0, npm 11.9.0, curl 8.19.0 |
| Install / start | Plan section 1: `npm install`, `DATA_FILE=data/qa-todos.json npm start`, base URL `http://localhost:3000`. App started and answered on every start. |

## Totals

| Ran | Passed | Failed | Inconclusive | Critical (P0) failed |
|---|---|---|---|---|
| 52 | 51 | 0 | 1 | 0 of 18 |

## Failed cases

None.

## Inconclusive cases

### TC-20 (P1) — Unicode and emoji title

- **Command:** `curl -s -i -X POST $B/todos -H "$J" -d '{"title":"Café ☕ 日本語 🚀"}'`
- **Expected:** `201`, `"title":"Café ☕ 日本語 🚀"`, and `GET /todos/<id>` returns the same title.
- **Actual:** `201 Created`, body `{"id":"f5be220f-…","title":"Caf\uFFFD ? ??? ??","done":false,"createdAt":"2026-12-31T09:54:59.421Z"}`. `GET` returned the same (mangled) title.
- **Why inconclusive, not fail:** the test client did not send the plan's input. A separate diagnostic (`curl --trace`, same command, other port and data file) shows curl sent 25 bytes: `... 43 61 66 e9 20 3f 20 3f 3f 3f 20 3f 3f ...` — `é` as Latin-1 `e9` and every other non-ASCII character as `?`. The correct UTF-8 string is `43 61 66 c3 a9 20 e2 98 95 20 e6 97 a5 e6 9c ac e8 aa 9e 20 f0 9f 9a 80`. Windows curl converts command-line arguments to the ANSI code page. The server stored exactly the bytes it got (invalid `e9` → U+FFFD).
- **Plan fix needed (QA):** send this body from a UTF-8 fixture file (as TC-51 does), e.g. `node -e` writes `data/tunicode.json`, then `-d @data/tunicode.json`.

## Passed cases

Match rules from plan section 3 applied: all 34 `createdAt` and all `id` values in todo bodies match the UUID v4 / ISO 8601 regexes; all 33 todo objects have exactly the keys `id,title,done,createdAt`; every non-204 response has `Content-Type: application/json; charset=utf-8`.

| ID | Pri | Actual status | Note |
|---|---|---|---|
| TC-01 | P0 | 201 | `"title":"Buy milk","done":false` |
| TC-02 | P1 | 201 | `"title":"Done task","done":true` |
| TC-03 | P1 | 201 | `"title":"Walk dog"` |
| TC-04 | P0 | 201 | title = 200 × `a` (checked by length) |
| TC-05 | P0 | 400 | VALIDATION_ERROR, details field `title` |
| TC-06 | P1 | 201 | title = 200 × `a` after trim |
| TC-07 | P0 | 400 | VALIDATION_ERROR, `title` |
| TC-08 | P0 | 400 | VALIDATION_ERROR, `title` |
| TC-09 | P1 | 400 | VALIDATION_ERROR, `title` |
| TC-10 | P1 | 400 | VALIDATION_ERROR, `title` |
| TC-11 | P1 | 400 | VALIDATION_ERROR, `title` |
| TC-12 | P1 | 400 | VALIDATION_ERROR, `done` |
| TC-13 | P1 | 400 | VALIDATION_ERROR, `done` |
| TC-14 | P1 | 400 | VALIDATION_ERROR, `title` and `done` |
| TC-15 | P0 | 400 | VALIDATION_ERROR, `id` and `createdAt`; follow-up list has no todo titled `x` |
| TC-16 | P2 | 400 | VALIDATION_ERROR, `foo` |
| TC-17 | P1 | 400 | VALIDATION_ERROR (field `body`) |
| TC-18 | P0 | 400 | INVALID_JSON, JSON body |
| TC-19 | P1 | 400 | VALIDATION_ERROR (`title is required`) |
| TC-21 | P1 | 200 | `[]` |
| TC-22 | P0 | 200 | `first` before `second`; createdAt 09:55:03.479Z ≤ 09:55:03.566Z |
| TC-23 | P0 | 200 | id = `$ID`, `"Buy milk"`, `done:false` |
| TC-24 | P0 | 404 | NOT_FOUND |
| TC-25 | P1 | 404 | NOT_FOUND |
| TC-26 | P0 | 200 | `done:true`, title `Buy milk`, id and createdAt equal TC-23 |
| TC-27 | P0 | 200 | `Buy oat milk`, `done:true` |
| TC-28 | P1 | 400 | VALIDATION_ERROR, message `at least one of title, done is required` |
| TC-29 | P1 | 400 | VALIDATION_ERROR `title`; follow-up title still `Buy oat milk` |
| TC-30 | P0 | 400 | VALIDATION_ERROR `id`, `createdAt`; follow-up unchanged |
| TC-31 | P1 | 400 | VALIDATION_ERROR `done` |
| TC-32 | P1 | 404 | NOT_FOUND |
| TC-33 | P1 | 404 | NOT_FOUND (not 400) |
| TC-34 | P1 | 400 | INVALID_JSON |
| TC-35 | P0 | 204 / 404 | empty body; then NOT_FOUND |
| TC-36 | P1 | 404 | NOT_FOUND |
| TC-37 | P2 | 404 | NOT_FOUND |
| TC-38 | P1 | 404 | NOT_FOUND JSON (`route GET /nope not found`), not HTML |
| TC-39 | P2 | 404 | NOT_FOUND; follow-up GET unchanged |
| TC-40 | P0 | 200 | `persist me` listed after restart with same id `08c27b69-…` and createdAt `09:55:09.266Z` |
| TC-41 | P1 | — | file created; printed `1` |
| TC-42 | P0 | — | logged `Failed to start: data file … is not valid JSON …`; `exit=1`; file still `{not json` |
| TC-43 | P0 | — | printed `50`; after restart `50` |
| TC-44 | P1 | 200 | on port 3100; restarted on 3000 after |
| TC-45 | P0 | — | bodies of TC-17, 18, 34, 38, 48, 50 have no `stack`, no `.js:` lines, no `F:\` or `node_modules` |
| TC-46 | P1 | 201 | title `<script>alert(1)</script>` exact; JSON content type |
| TC-47 | P1 | 404 | NOT_FOUND; body has no `"dependencies"` |
| TC-48 | P1 | 400 / 201 | VALIDATION_ERROR `__proto__`; then `y` with `done:false` |
| TC-49 | P1 | 400 | VALIDATION_ERROR; follow-up list has no todo titled `x` |
| TC-50 | P1 | 413 / 200 | `PAYLOAD_TOO_LARGE`, `request body must be at most 100 KB`; server still up |
| TC-51 | P1 | 201 | title = 200 × 🚀 (200 code points) |
| TC-52 | P1 | 400 | VALIDATION_ERROR `title` |

## Execution notes

- Commands were run verbatim from the plan in one Git Bash script; raw output kept by the executor (`run2/raw.log`, 661 lines).
- "Stop" (Ctrl+C) was done with `taskkill /F /T` on the process listening on the port.
- Clean store at the start of 4.1, 4.5 and 4.6, and in TC-21/41/43 as written. No reset between 4.2, 4.3 and 4.4 because 4.3 and 4.4 use `ID` from TC-23.
- TC-42 was wrapped in `timeout 20` so a hang could not block the run. The server exited by itself (`exit=1`); the timeout did not fire.
- TC-44 output was cut to 400 characters for the log only; status line `200 OK` is in the log.
- `npm install` marks `package-lock.json` as modified (line endings only, empty `git diff`). Not committed.
- Run 1 is void; see `reports/test-report-todo-api-1.md`.
