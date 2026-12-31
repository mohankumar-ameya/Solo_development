# Spec: Todo List REST API

Branch: `todo-api-fresh` · Repo: https://github.com/mohankumar-ameya/Solo_development.git · Folder: `F:\Solo_development`

## 1. What the user wants

Round 2 additions (filter, priority, due date, sort, toggle) are in [spec-todo-round-2.md](spec-todo-round-2.md).

A simple REST API to manage a todo list: create, list, get one, update and delete todos.
Storage is a JSON file on disk. No database. Starts with `npm start` on port 3000.

## 2. Done when

- [ ] `npm install && npm start` starts the server on port 3000 (overridable with `PORT`).
- [ ] All five endpoints in section 4 behave as specified, including status codes and bodies.
- [ ] Invalid input returns `400` with the error shape in section 5.
- [ ] Unknown or malformed id returns `404`.
- [ ] Todos survive a server restart (persisted in the JSON file).
- [ ] If the data file does not exist, the server creates it on first write and treats it as an empty list on read.
- [ ] Every case in the QA test plan (`tests/`) passes when run by TestRunner.

## 3. Data model

```json
{
  "id": "3f1c2a9e-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  "title": "Buy milk",
  "done": false,
  "createdAt": "2026-12-31T09:45:00.000Z"
}
```

| Field | Type | Rules |
|---|---|---|
| `id` | string (UUID v4) | Server-generated with `crypto.randomUUID()`. Read-only. |
| `title` | string | Required on create. Trimmed. Length 1–200 after trimming, counted in Unicode code points (`[...title].length`), so one emoji = 1 character. |
| `done` | boolean | Optional on create, default `false`. Must be a real JSON boolean (not `"true"`, not `1`). |
| `createdAt` | string (ISO 8601 UTC) | Server-set at creation with `new Date().toISOString()`. Read-only. |

Storage file: `data/todos.json` (path overridable with env `DATA_FILE`, so a test run can use a clean file).
File content is a JSON array of todo objects. `data/` is git-ignored.

## 4. API

All request and response bodies are JSON (`Content-Type: application/json`).

| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| POST | `/todos` | `{ "title": string, "done"?: boolean }` | `201` + created todo | `400` |
| GET | `/todos` | — | `200` + array of todos (order and filters: see [spec-todo-round-2.md](spec-todo-round-2.md)) | — |
| GET | `/todos/:id` | — | `200` + todo | `404` |
| PATCH | `/todos/:id` | `{ "title"?: string, "done"?: boolean }` (at least one) | `200` + updated todo | `400`, `404` |
| DELETE | `/todos/:id` | — | `204`, empty body | `404` |

Notes:
- `PATCH` is a partial update. Fields not sent stay unchanged.
- `PUT` is out of scope (one update verb keeps it simple).
- Any other route returns `404` with the error shape.

## 5. Error shape

Every error response uses one shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "title is required", "details": [ { "field": "title", "message": "title is required" } ] } }
```

| Status | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Field rules broken (section 6). `details` lists every broken field. |
| 400 | `INVALID_JSON` | Body is not valid JSON. |
| 413 | `PAYLOAD_TOO_LARGE` | Body is over 100 KB (Express `express.json()` default limit; error type `entity.too.large`). |
| 404 | `NOT_FOUND` | Unknown id, or unknown route. |
| 500 | `INTERNAL_ERROR` | Unexpected failure (e.g. file write error). Message is generic; no stack trace in the body. |

## 6. Validation rules and edge cases

Create (`POST`):
- Body missing, not an object, or an array → `400 VALIDATION_ERROR`.
- `title` missing, `null`, not a string → `400`.
- `title` empty or only whitespace → `400`.
- `title` longer than 200 characters after trim → `400`. Exactly 200 is OK.
- `done` present but not a boolean → `400`.
- Unknown extra fields (e.g. `id`, `createdAt`, `foo`) → `400 VALIDATION_ERROR` listing them. Clients cannot set `id` or `createdAt`.

Update (`PATCH`):
- Same `title` / `done` rules as create.
- Empty object `{}` → `400` ("at least one of title, done is required").
- Unknown fields, `id`, `createdAt` → `400`.
- Id check comes first: unknown id with bad body → `404`.

General:
- Malformed JSON → `400 INVALID_JSON` (handle the `express.json()` parse error).
- Body over 100 KB → `413 PAYLOAD_TOO_LARGE`. Server stays up.
- Id that is not a valid UUID → `404` (not 400; the resource simply does not exist).
- Writes go through one in-process queue so two requests at the same time cannot corrupt the file. Write to a temp file, then rename over `todos.json` (atomic replace).
- Corrupt `todos.json` at startup → log an error and exit with a non-zero code. Do not silently overwrite user data.

## 7. Suggested structure

```
package.json          scripts: start, test
src/server.js         reads PORT, starts app
src/app.js            builds the Express app (exported for tests)
src/store.js          load/save JSON file, write queue
src/validate.js       title/done/unknown-field checks
src/todos-router.js   the five routes
src/errors.js         error classes + error-handling middleware
tests/                owned by QA: written test plan (curl command + expected result per case)
```

`app.js` exports the app without calling `listen`, so it stays easy to test later.

## 8. Technology choices

| Choice | Reason |
|---|---|
| Node.js 18+ | User request; gives built-in `crypto.randomUUID()`. |
| Express 4 | User request; most proven Node HTTP framework. |
| JSON file via `fs/promises` | User request; no extra dependency. |
| Hand-written validation | Two fields only; a schema library adds weight for little gain. |
| UUID v4 ids | No counter to persist; ids are not guessable. |
| Written curl test plan (QA) | Matches the team flow: QA writes cases, TestRunner runs them against `npm start`. |

## 9. Out of scope

Automated test suite (Jest etc.) — separate task only if the user asks. Authentication, pagination, search, `PUT`, multiple users, Docker, deployment, a UI.

## 10. Tasks

1. Project setup: `package.json` (Express, `npm start`), `.gitignore` (`node_modules/`, `data/`), `src/server.js`, `src/app.js`, 404 handler, error middleware with the section 5 shape.
2. Store: `src/store.js` — load (missing file = empty list, corrupt = exit), atomic save, write queue, `DATA_FILE` env.
3. Validation: `src/validate.js` — rules in section 6 for create and update.
4. Routes: POST, GET list, GET one, PATCH, DELETE in `src/todos-router.js`.
5. README: how to run, endpoint list, one curl example per endpoint.
