# Test Report: Todo API — Run 3 (TC-20 rerun)

| Item | Value |
|---|---|
| Branch | `todo-api-fresh` |
| HEAD at run | `4178bc0` (same before and after). Application code identical to `e35f2dc`: `git diff e35f2dc 4178bc0 -- src package.json` is empty |
| Plan | `tests/todo-api-test-plan.md` v3 (`4178bc0`) |
| Date | 2026-12-31, started 09:59:16Z (15:29:16 IST) |
| Executor | Test Execution Engineer_bot, Git Bash on Windows 11, Node v24.14.0, curl 8.19.0 |
| Scope | TC-20 only, as asked by QA. It was inconclusive in run 2; the other 51 cases passed in run 2 on the same application code. |

## Totals

Ran 1 · Passed 1 · Failed 0 · Inconclusive 0

Combined with run 2, at application code `e35f2dc`: **52 of 52 cases passed** (18 of 18 critical).

## Failed cases

None.

## Passed cases

### TC-20 (P1) — Unicode and emoji title

- **Setup:** section 2 fixture line; `data/tunicode.json` bytes are correct UTF-8 (`... 43 61 66 c3 a9 20 e2 98 95 20 e6 97 a5 e6 9c ac e8 aa 9e 20 f0 9f 9a 80 ...`). Server started on a clean store with `DATA_FILE=data/qa-todos.json npm start`.
- **Commands:** verbatim from plan v3 (POST from fixture with `-w '%{http_code}\n'`, node title compare, GET by id and node compare).
- **Expected:** prints `201`, `true`, `true`.
- **Actual:** printed `201`, `true`, `true`. Response body: `{"id":"605b70de-b5b8-4e76-99fb-28e4b9f588b7","title":"Café ☕ 日本語 🚀","done":false,"createdAt":"2026-12-31T09:59:18.471Z"}` (id and createdAt formats OK).

## Inconclusive cases

None.

## Notes

- Cleanup from plan section 6 done; server stopped.
- `package-lock.json` still shows as modified after `npm install` (line endings only). Not committed.
