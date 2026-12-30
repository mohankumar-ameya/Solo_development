# Spec: API key auth, stats, bulk delete, health, README (round 3)

- Slug: `api-auth`
- Branch: `api_auth` (branch name chosen by the user)
- Repo: https://github.com/mohankumar-ameya/Solo_development.git
- Date: 2026-12-30
- Builds on: `docs/spec-todo-api.md` and `docs/spec-todo-enhancements.md`. Everything there stays valid unless this spec changes it.

## 1. User story

As the owner of the Todo API, I want every request to need a secret API key, plus a stats endpoint, a "clear completed" call, a health check and a README, so that only I can use the API and anyone can learn how to call it.

## 2. Acceptance criteria

1. The server reads the key from env var `API_KEY`. If `API_KEY` is unset, empty or whitespace-only, the server logs a clear error and exits with a non-zero code.
2. Every request without a correct `X-API-Key` header returns `401 UNAUTHORIZED`. Exception: `GET /health` (see section 4, **pending owner confirmation**).
3. `GET /todos/stats` returns `200` with `total`, `done`, `pending` and `byPriority` (`low`, `medium`, `high`) counts over all todos.
4. `DELETE /todos/completed` removes every todo with `done: true` and returns `200` with `{"deleted": n}`.
5. `GET /health` returns `200` with `{"status":"ok","version":"<version from package.json>"}`.
6. `README.md` lists every endpoint, shows a curl example for each, and explains how to set the API key.
7. All round-1 and round-2 behaviour is unchanged for requests that send the correct key.

## 3. Data model

No change to the todo or the data file.

### Config

| Env var | Required | Rules |
|---|---|---|
| `API_KEY` | yes | Any non-empty string. Leading/trailing whitespace is trimmed when read. Never logged, never returned in a response. |
| `TODOS_FILE` | no | Unchanged from round 1. |

Why refuse to start without a key: "allow all" when the key is missing would silently turn auth off. Failing at startup is loud and safe.

### Stats response

```json
{
  "total": 5,
  "done": 2,
  "pending": 3,
  "byPriority": { "low": 1, "medium": 3, "high": 1 }
}
```

- All keys are always present. A count with no todos is `0`. An empty store returns all zeros.
- `done + pending === total`. `low + medium + high === total`.
- Old todos without `priority` count as `medium` (round-2 load default).

### Bulk delete response

```json
{ "deleted": 2 }
```

## 4. API contract

All error bodies use the existing shape `{"error":{"code","message"}}`.

### Authentication (all routes)

| Case | Result |
|---|---|
| Header `X-API-Key` missing | `401 UNAUTHORIZED` |
| Header present but empty or whitespace-only | `401 UNAUTHORIZED` |
| Header present but different from `API_KEY` | `401 UNAUTHORIZED` |
| Header equals `API_KEY` | Request continues |

Rules:
- One code (`UNAUTHORIZED`) and one message (`"missing or invalid API key"`) for all three failure cases. The response does not say which case happened.
- The header **name** is case-insensitive (HTTP rule): `x-api-key` works.
- The header **value** is case-sensitive and compared exactly. Node already removes leading/trailing spaces from header values, so `" secret "` equals `"secret"`. No other trimming or normalisation.
- Compare in constant time: SHA-256 both strings, then `crypto.timingSafeEqual` on the two digests. Hashing first makes the lengths equal, so length does not leak.
- **Auth runs first**, before route matching, id validation and JSON parsing. So an unknown route without a key → `401`, and with a key → `404`. A malformed JSON body without a key → `401`.
- Auth applies to every method and path, except `GET /health` (below).
- Never log the received key or `API_KEY`.

### `GET /health` — new (no auth: pending owner confirmation)

- **Pending:** the user said "every request needs X-API-Key". I asked whether `/health` may skip the key. Current default: **public** (no key needed), so uptime checks work without a secret. If the user says "protected", `/health` follows the normal auth rule and nothing else changes.
- Only `GET /health` is public. Other methods on `/health` follow normal auth: without key `401`, with key `404`.
- `200`:
  ```json
  { "status": "ok", "version": "1.0.0" }
  ```
- `version` is the `version` field of `package.json`, read once at startup (`require('../package.json').version`).

### `GET /todos/stats` — new

- Query params are ignored (`?done=true` does not filter stats).
- `200` — the stats object from section 3.
- `401` — auth failure.

### `DELETE /todos/completed` — new

- Removes every todo with `done: true` in one write to the data file.
- Body is ignored and not parsed.
- `200` — `{"deleted": n}`. When no todo is done: `200` with `{"deleted": 0}` (same status, so the client needs no special case).
- `nextId` does not change. Deleted ids are never reused.
- `401` — auth failure.

Why `200` with a count instead of `204`: the count tells the caller what happened without a second request.

### Route precedence

`/todos/stats` and `/todos/completed` must be registered before `/todos/:id`. Other methods on these paths fall through to the existing `/:id` rules:

| Request (with key) | Result | Why |
|---|---|---|
| `GET /todos/stats` | `200` stats | new route |
| `DELETE /todos/completed` | `200` count | new route |
| `GET /todos/completed` | `400 INVALID_ID` | falls to `GET /:id`, `completed` fails the id regex |
| `DELETE /todos/stats` | `400 INVALID_ID` | falls to `DELETE /:id` |
| `PATCH /todos/stats` | `400 INVALID_ID` | falls to `PATCH /:id` |
| `POST /todos/stats` | `404 NOT_FOUND` | no `POST /:id` route |

## 5. Edge cases

1. **No API_KEY at startup** — `npm start` without `API_KEY` (or `API_KEY=""` or `API_KEY="   "`) → error message on stderr, exit code ≠ 0, port 3000 not opened.
2. **Wrong case key** — `API_KEY=Secret`, header `secret` → `401`.
3. **Header name case** — `x-api-key: <key>` → accepted.
4. **Auth before 404/400** — `GET /nope` without key → `401`; with key → `404`. `GET /todos/abc` without key → `401`; with key → `400 INVALID_ID`.
5. **Stats on empty store** — all counts `0`, all priority keys present.
6. **Clear completed twice** — first call `{"deleted": n}`, second call `{"deleted": 0}`. Pending todos are not touched.
7. **Clear completed then create** — the next id continues after the highest id ever used.
8. **Health without key** — `200` (while `/health` is public).

## 6. Non-goals

- More than one key, key rotation, per-user keys, scopes.
- Rate limiting, lockout after failed attempts.
- HTTPS (run behind a proxy if needed).
- Keys in query string or `Authorization: Bearer` header. Only `X-API-Key`.
- Stats filters or stats per due date.
- An OpenAPI / Swagger document. The README is the API reference.

## 7. Tech choices

| Choice | Reason |
|---|---|
| Express middleware `requireApiKey(apiKey)` mounted with `app.use` before all routers (after `GET /health`) | One place enforces auth, so a new route cannot forget it. |
| `crypto.createHash('sha256')` + `crypto.timingSafeEqual` | Built into Node. Stops timing attacks on the key with no dependency. |
| `createApp({ file, apiKey })` | Tests pass a known key without touching `process.env`. |
| Startup check in `server.js` | The app factory stays pure. The process decides whether it can start. |
| Version via `require('../package.json')` | One source of truth. No build step. |
| README in Markdown at repo root | GitHub renders it on the repo page. |

## 8. README contents

`README.md` replaces the current placeholder. Required sections:

1. One-line description.
2. Requirements: Node 18+ to run, Node 22.12+ for `npm test`.
3. Setup: `npm install`, set `API_KEY`, `npm start`. Show Git Bash / macOS / Linux (`API_KEY=your-key npm start`) and PowerShell (`$env:API_KEY="your-key"; npm start`).
4. Config table: `API_KEY`, `TODOS_FILE`.
5. Authentication: header name, 401 behaviour, `/health` exception (if it stays public).
6. Todo object: all six fields with types and rules.
7. Endpoint table: method, path, purpose, success status.
8. One curl example per endpoint (bash, single-quoted JSON, includes `-H 'X-API-Key: your-key'`).
9. Error shape and the list of error codes, including `UNAUTHORIZED`.
10. Running tests: `npm test`.

Do not put a real key in the README. Use `your-key` as the placeholder.

## 9. Changes to earlier specs

| Earlier item | Now |
|---|---|
| All endpoints open | All endpoints need `X-API-Key`, except `GET /health` (pending). |
| Error codes: 4 + `INTERNAL_ERROR` | Adds `UNAUTHORIZED` (401). |
| Existing tests | Must send the key. Use a fixed test key passed to `createApp`. |

## 10. Tasks

Each task is 1–3 hours. Commit and push after each.

| # | Task | Done when |
|---|---|---|
| 1 | Auth: `API_KEY` startup check in `server.js`, `requireApiKey` middleware (SHA-256 + `timingSafeEqual`), `UNAUTHORIZED` error, `createApp({ file, apiKey })`. Update existing tests to send the key. | AC1, AC2, AC7 pass. Edge cases 1–4 behave as specified. All existing tests pass with the key. |
| 2 | `GET /health` (public, before auth) and `GET /todos/stats` (before `/:id`). | AC3, AC5 pass. Edge cases 5, 8 behave as specified. Route table in section 4 holds for `stats`. |
| 3 | `DELETE /todos/completed` (before `/:id`, one file write, body not parsed). | AC4 passes. Edge cases 6, 7 behave as specified. Route table holds for `completed`. |
| 4 | `README.md` per section 8. Vitest tests for every new AC and edge case. | AC6 met. `npm test` passes. Then hand off to @QA Engineer. |
