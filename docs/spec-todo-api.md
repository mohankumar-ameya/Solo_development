# Spec: Todo List REST API

- Slug: `todo-api`
- Branch: `feature/todo-api`
- Repo: https://github.com/mohankumar-ameya/Solo_development.git
- Date: 2026-12-30

## 1. User story

As a developer on a test project, I want a small REST API to create, list, read, update and delete todos, so that I have a simple, predictable backend that stores its data in a JSON file.

## 2. Acceptance criteria

1. `npm start` starts the server on port 3000. With no data file present, `GET /todos` returns `200` and `[]`.
2. `POST /todos` with `{"title":"Buy milk"}` returns `201` and a todo with `id: 1`, `title: "Buy milk"`, `done: false`, and an ISO 8601 UTC `createdAt`.
3. `GET /todos` returns all todos sorted by `id` ascending. `GET /todos/:id` returns one todo.
4. `PATCH /todos/:id` changes only the fields sent (`title` and/or `done`) and returns `200` with the updated todo. `DELETE /todos/:id` returns `204` with no body.
5. Bad input (missing/blank/too long title, wrong types, malformed JSON, malformed id) returns `400` in the error shape from section 5.
6. A well-formed id that does not exist returns `404` in the same error shape.
7. Data survives a server restart (it is read from and written to the JSON file).

## 3. Data model

### Todo

| Field | Type | Rules |
|---|---|---|
| `id` | integer | Server-assigned. Starts at 1, increments by 1, never reused (also not after delete). Read-only. |
| `title` | string | Required on create. Trimmed before validation and storage. Length after trim: 1–200 characters. Read-write. |
| `done` | boolean | Optional on create, default `false`. Must be a JSON boolean. Read-write. |
| `createdAt` | string | ISO 8601 UTC, from `new Date().toISOString()`, e.g. `2026-12-30T09:30:00.000Z`. Set once on create. Read-only. |

### Character count

"200 characters" means Unicode code points: `[...title].length`, not `title.length` (UTF-16 units) and not bytes.
- `"é"`, `"中"` and `"😀"` each count as 1.
- A multi-code-point emoji (for example a ZWJ family emoji or a flag) counts as more than 1. This is accepted. Reason: grapheme counting needs `Intl.Segmenter` and adds complexity for no value in a test project.

### Storage file

- Path: env var `TODOS_FILE`. Default: `./data/todos.json` (relative to the project root).
- Format:

```json
{
  "nextId": 3,
  "todos": [
    { "id": 1, "title": "Buy milk", "done": false, "createdAt": "2026-12-30T09:30:00.000Z" }
  ]
}
```

- `nextId` is stored so ids are never reused after a delete.
- If the file does not exist at startup, the server creates it (and its folder) with `{"nextId":1,"todos":[]}`.
- **Reset for tests:** stop the server, delete the file (or point `TODOS_FILE` at a new path), start the server. The next created todo has `id: 1`.
- If the file exists but is not valid JSON, the server logs a clear error and exits with a non-zero code. It does not overwrite the file.
- `data/` is in `.gitignore`.

## 4. API contract

Base URL: `http://localhost:3000`. All request and response bodies are JSON (`Content-Type: application/json`), except the `204` response.

### Shared validation rules

| Rule | Result |
|---|---|
| Body is not valid JSON | `400 INVALID_JSON` |
| Body is valid JSON but not an object (array, string, number, `null`) | `400 VALIDATION_ERROR` |
| `title` present but not a string | `400 VALIDATION_ERROR` |
| `title` empty or whitespace-only after trim | `400 VALIDATION_ERROR` |
| `title` longer than 200 code points after trim | `400 VALIDATION_ERROR` |
| `done` present but not a boolean (`"yes"`, `"true"`, `1`, `null`) | `400 VALIDATION_ERROR` |
| Unknown fields (for example `priority`) | Ignored. Not stored, not returned. |
| `id` or `createdAt` in the body | Ignored. The client cannot set them. |
| `:id` is not a positive integer in decimal form (`abc`, `0`, `-1`, `1.5`, `01`, `1e3`) | `400 INVALID_ID` |
| `:id` is well formed but no todo has it | `404 NOT_FOUND` |

`:id` rule as a regex: `^[1-9][0-9]*$`.

Check order for `/todos/:id` routes: (1) id format → `400 INVALID_ID`, (2) todo exists → `404 NOT_FOUND`, (3) JSON parse → `400 INVALID_JSON`, (4) body rules → `400 VALIDATION_ERROR`. Example: `PATCH /todos/999` with `{}` → `404`.

### Endpoints

#### `POST /todos` — create

Request:
```json
{ "title": "Buy milk", "done": false }
```
- `title` required. `done` optional (default `false`).

Responses:
- `201` — created todo:
  ```json
  { "id": 1, "title": "Buy milk", "done": false, "createdAt": "2026-12-30T09:30:00.000Z" }
  ```
- `400` — `title` missing, plus every rule in the table above.

#### `GET /todos` — list

- `200` — array of todos sorted by `id` ascending. `[]` when empty. No pagination, no filters.

#### `GET /todos/:id` — get one

- `200` — the todo.
- `400 INVALID_ID` — malformed id.
- `404 NOT_FOUND` — no such todo.

#### `PATCH /todos/:id` — partial update

Request (any subset, at least one):
```json
{ "title": "Buy oat milk", "done": true }
```

Responses:
- `200` — the full updated todo. `id` and `createdAt` do not change.
- `400 INVALID_ID` — malformed id.
- `400 VALIDATION_ERROR` — body has neither `title` nor `done` (for example `{}` or only unknown fields), plus every rule in the table above.
- `404 NOT_FOUND` — no such todo.

Sending the same values again is valid and returns `200`.

#### `DELETE /todos/:id` — delete

- `204` — deleted, empty body.
- `400 INVALID_ID` — malformed id.
- `404 NOT_FOUND` — no such todo (also on a second delete of the same id).

#### Any other route or method

- `404 NOT_FOUND` in the error shape (for example `GET /foo`, `PUT /todos/1`).

## 5. Error shape

Every error response (400, 404, 500) uses this body:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "title must be 1-200 characters"
  }
}
```

| `code` | Status | When |
|---|---|---|
| `INVALID_JSON` | 400 | Request body is not parseable JSON |
| `VALIDATION_ERROR` | 400 | Body fails a validation rule |
| `INVALID_ID` | 400 | `:id` fails `^[1-9][0-9]*$` |
| `NOT_FOUND` | 404 | Todo or route does not exist |
| `INTERNAL_ERROR` | 500 | Unexpected error (for example file write failure). No stack trace in the body. |

- `message` is human-readable and names the field. Tests assert on `status` and `error.code`, not on exact `message` text.
- On the first failing rule, return that error. No need to collect all errors.

## 6. Edge cases

1. **Whitespace title** — `"   "` → 400. `"  Buy milk  "` → stored and returned as `"Buy milk"`.
2. **Exactly 200 vs 201 code points** — 200 → 201 Created, 201 → 400. 200 emoji `😀` → valid (200 code points, 400 UTF-16 units).
3. **Wrong types** — `"done": "true"`, `"title": 123`, `"done": null` → 400. No type coercion.
4. **Id after delete** — create 1, 2; delete 2; create → id 3 (not 2). Also true after a restart (because `nextId` is in the file).
5. **Malformed vs missing id** — `/todos/abc` → 400 `INVALID_ID`; `/todos/999` → 404 `NOT_FOUND`.
6. **Malformed JSON** — body `{"title":` → 400 `INVALID_JSON` (not Express's default HTML error page).
7. **No / wrong Content-Type on POST** — the body is not parsed, so `title` is missing → 400 `VALIDATION_ERROR`.
8. **Empty PATCH** — `{}` → 400 `VALIDATION_ERROR`.
9. **Client sends id / createdAt** — ignored on POST and PATCH. The stored values do not change.

## 7. Non-goals

- Authentication or users.
- Pagination, filtering, sorting options, search.
- `PUT` (full replace). Update is `PATCH` only.
- Multi-process or concurrent-writer safety. One server process owns the file.
- A database.
- A UI.
- Configurable port. The server listens on 3000.

## 8. Tech choices

| Choice | Reason |
|---|---|
| Node.js 18+ to run, 22.12+ to run tests | You asked for Node. The server runs on 18+. Vitest 5 requires Node 22.12+, so `npm test` needs that. |
| Express 4 | You asked for Express. 4 is stable and widely documented. |
| JSON file via `fs` (sync read/write) | You asked for a JSON file. Sync writes in one process serialize naturally, so no lock is needed. |
| Write to temp file, then `rename` | Stops a crash mid-write from corrupting the data file. |
| No validation library | Four fields do not justify a dependency. Plain functions are easy to read. |
| Vitest + supertest | Fast, zero-config tests that call the app without opening a port. |
| `createApp({ file })` factory separate from `server.js` | Tests can point each run at a temp file. |

Suggested layout:

```
package.json        "start": "node src/server.js", "test": "vitest run"
src/server.js       reads TODOS_FILE, calls createApp, listens on 3000
src/app.js          createApp({ file }) -> Express app (routes + error handler)
src/store.js        load / save / nextId over the JSON file
src/validate.js     validateId, validateCreate, validatePatch
test/todos.test.js  Vitest + supertest
.gitignore          node_modules/, data/
```

## 9. Tasks

Each task is 1–3 hours. Commit and push after each.

| # | Task | Done when |
|---|---|---|
| 1 | Scaffold: `package.json`, Express, `.gitignore`, `src/server.js`, `src/app.js`, `src/store.js` (create file if missing, `TODOS_FILE` env, atomic write, exit on corrupt file), `GET /todos`, error handler + 404 fallback in the section 5 shape. | `npm start` listens on 3000. `curl localhost:3000/todos` returns `[]`. `curl localhost:3000/foo` returns 404 `NOT_FOUND` JSON. Data file is created. |
| 2 | `POST /todos` and `GET /todos/:id` with `src/validate.js` (title trim + code-point length, done boolean, id regex) and `INVALID_JSON` handling. | Acceptance criteria 2, 3, 5, 6 pass by curl. Edge cases 1, 2, 3, 5, 6, 7, 9 (POST part) behave as specified. |
| 3 | `PATCH /todos/:id` and `DELETE /todos/:id`. Persist `nextId`. | Acceptance criteria 4 and 7 pass. Edge cases 4, 8, 9 (PATCH part) behave as specified. |
| 4 | Vitest + supertest suite: one test per acceptance criterion and per edge case, each using a temp `TODOS_FILE`. | `npm test` passes. Then hand off to @QA Engineer. |
