# Test Report: Todo API — Run 6 (TC-124 rerun)

| Item | Value |
|---|---|
| Branch | `feature/auth` |
| HEAD at run | `c729451`, same before and after. Application code identical to `6ed92f5`: `git diff 6ed92f5 c729451 -- src package.json` is empty |
| Plan | `tests/todo-api-test-plan.md` v5.1 (`c729451`) |
| Date | 2026-12-31, started 10:32:46Z (16:02:46 IST) |
| Executor | Test Execution Engineer_bot, Git Bash on Windows 11, Node v24.14.0, curl 8.19.0 |
| Scope | TC-124 only, as asked by QA. The other 136 cases passed in run 5 on the same application code. |

## Totals

Ran 1 · Passed 1 · Failed 0 · Inconclusive 0

Combined with run 5, at application code `6ed92f5`: **137 of 137 cases passed** (41 of 41 critical).

## Failed cases

None.

## Passed cases

### TC-124 (P1) — Key never logged (runtime + source check)

- **Setup:** section 2 variables and `curl` function; clean store; `data/server.log` removed; normal start command (`API_KEY=qa-secret-key-123 … npm start 2>&1 | tee -a data/server.log`).
- **Commands:** TC-104 and TC-105 again (both `401`, E(UNAUTHORIZED)); `grep -c -e 'qa-secret-key-123' -e 'wrong-key-xyz' data/server.log`; `grep -nE 'console\.' src/*.js`.
- **Expected:** first grep prints `0`; no listed line logs `process.env.API_KEY`, `req.headers`, `req.get(` or `X-API-Key`.
- **Actual:** first grep printed `0`. Second grep listed:
  ```
  src/errors.js:45:  console.error(err);
  src/server.js:5:  console.error('API_KEY is required');
  src/server.js:18:    console.log(`Todo API listening on http://localhost:${port}`);
  src/server.js:23:  console.error(`Failed to start: ${err.message}`);
  ```
  None logs the key, headers, `req.get(` or `X-API-Key`. `src/errors.js:45` logs the error object only for unexpected errors (after the INVALID_JSON, PAYLOAD_TOO_LARGE and HttpError branches), not the request.

## Inconclusive cases

None.

## Notes

- `data/server.log` content: npm banner and `Todo API listening on http://localhost:3000` only.
- Server stopped and test data removed after the run. `package-lock.json` still shows as modified (line endings only). Not committed.
