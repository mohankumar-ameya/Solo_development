# Spec: Todo API — Round 3 (API key auth, stats, delete completed)

Branch: `feature/auth` (created from `todo-api-fresh` at `1c81826`) · Repo: https://github.com/mohankumar-ameya/Solo_development.git · Folder: `F:\Solo_development`
Builds on: [spec-todo-api.md](spec-todo-api.md) and [spec-todo-round-2.md](spec-todo-round-2.md). Everything there still holds unless this file changes it.

## 1. What the user wants

- Simple API key auth: every request needs an `X-API-Key` header, else `401`. The key comes from an environment variable.
- `GET /todos/stats`: total, done, pending, and count per priority.
- `DELETE /todos/completed`: remove all done todos.

## 2. Done when

- [ ] Server reads the key from `API_KEY`. If `API_KEY` is missing or empty, the server logs an error and exits with a non-zero code.
- [ ] Every request without the right `X-API-Key` gets `401`, before any other check.
- [ ] Every request with the right key behaves exactly as in rounds 1–2.
- [ ] `GET /todos/stats` and `DELETE /todos/completed` behave as in section 4.
- [ ] README explains how to set `API_KEY` and shows the header in every curl example.
- [ ] Every case in the QA test plan passes when run by TestRunner.

## 3. Authentication

| Rule | Detail |
|---|---|
| Key source | Env var `API_KEY`, read once at startup. One key only. |
| Missing `API_KEY` at startup | Log `API_KEY is required` and exit non-zero. The server never runs open. |
| Header | `X-API-Key` (header name is case-insensitive, as in HTTP). |
| Match | Exact, case-sensitive. The app does no trimming of its own; Node's HTTP parser already strips leading/trailing spaces from header values (HTTP standard), so `"  key  "` arrives as `"key"` and passes. Spaces inside the value → no match → `401`. Compare with `crypto.timingSafeEqual` (check lengths first) to avoid timing leaks. |
| Fail | Header missing, empty, or wrong → `401`, body `{ "error": { "code": "UNAUTHORIZED", "message": "missing or invalid API key" } }`. Same message for missing and wrong (do not reveal which). |
| Scope | Every request: all `/todos` routes and unknown routes. No public endpoints. |
| Order | Auth runs first, before body parsing and routing. So with no/wrong key: malformed JSON → `401`, unknown route → `401`, unknown id → `401`, body over 100 KB → `401`. |
| Logging | Never log the key or the received header value. |

Add `401 | UNAUTHORIZED` to the error code table of the base spec.

## 4. New endpoints

Both paths are registered before `/:id` routes.

### GET /todos/stats

`200`:

```json
{ "total": 5, "done": 2, "pending": 3, "byPriority": { "low": 1, "medium": 3, "high": 1 } }
```

- `pending` = todos with `done: false`. `total = done + pending`.
- `byPriority` always has all three keys, `0` when none. Counts all todos (done and pending).
- Old todos without a stored priority count as `medium` (store defaults from round 2).
- Empty store → all zeros.
- Query parameters are ignored (no `?done=` filtering on stats).

### DELETE /todos/completed

`200`:

```json
{ "deleted": 2 }
```

- Removes every todo with `done: true` in one store write (through the write queue).
- No done todos → `200 { "deleted": 0 }`, file unchanged in content.
- Request body is ignored (global body parsing still applies after auth, like the toggle route).
- Why `200` with a count, not `204`: the caller learns how many were removed without a second request.

## 5. Edge cases

- `DELETE /todos/completed` must not hit `DELETE /todos/:id` ("completed" is not a UUID; it would give 404 if routed wrong).
- `GET /todos/stats` must not hit `GET /todos/:id` (same reason).
- `POST /todos/stats` or other methods on these paths → `404 NOT_FOUND` (after auth passes).
- `X-API-Key` sent twice → Node joins values with `, `, which will not match → `401`.

## 6. Technology choices

| Choice | Reason |
|---|---|
| One static key in `API_KEY` | User request; simplest auth that works. |
| Express middleware before `express.json()` | One place enforces auth for every route, including 404s and bad bodies. |
| `crypto.timingSafeEqual` | Built into Node; avoids leaking the key through response timing. |
| Fail fast without `API_KEY` | A missing key must not silently turn auth off. |

## 7. Out of scope

Multiple keys, key rotation, users/roles, OAuth/JWT, rate limiting, HTTPS, a public health endpoint, stats filtered by query, undo for delete.

## 8. Tasks

1. Auth: `API_KEY` check at startup in `server.js`; auth middleware first in `app.js`; `UNAUTHORIZED` error.
2. `GET /todos/stats`.
3. `DELETE /todos/completed`.
4. README: setting `API_KEY`, header in all curl examples, the two new endpoints.
