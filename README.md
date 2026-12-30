# Solo_development

A small Todo List REST API (Node.js + Express) that stores its data in a JSON file and protects every endpoint with an API key.

## Requirements

- Node.js 18+ to run the server
- Node.js 22.12+ to run the tests (`npm test`, Vitest 5)

## Setup

```bash
npm install
```

Start the server with an API key. The server listens on port 3000.

Git Bash / macOS / Linux:

```bash
API_KEY=your-key npm start
```

PowerShell:

```powershell
$env:API_KEY="your-key"; npm start
```

If `API_KEY` is not set (or is empty), the server prints an error and exits.

## Configuration

| Env var | Required | Default | Purpose |
|---|---|---|---|
| `API_KEY` | yes | — | Secret key clients must send in `X-API-Key`. Leading/trailing spaces are trimmed. |
| `TODOS_FILE` | no | `./data/todos.json` | Path to the JSON data file. Created on first start if missing. |

To start with an empty store, stop the server, delete the data file, and start again.

## Authentication

Every request must send the key in the `X-API-Key` header:

```bash
curl -H 'X-API-Key: your-key' http://localhost:3000/todos
```

- A missing, empty or wrong key returns `401` with code `UNAUTHORIZED`.
- The key value is case-sensitive. The header name is not (`x-api-key` works).
- Exception: `GET /health` is public and needs no key.

## Todo object

```json
{
  "id": 1,
  "title": "Buy milk",
  "done": false,
  "priority": "medium",
  "dueDate": "2027-01-15",
  "createdAt": "2026-12-30T09:30:00.000Z"
}
```

| Field | Type | Rules |
|---|---|---|
| `id` | integer | Set by the server. Starts at 1, never reused. Read-only. |
| `title` | string | Required on create. Trimmed. 1–200 characters. |
| `done` | boolean | Optional, default `false`. |
| `priority` | string | `low`, `medium` or `high` (lowercase). Optional, default `medium`. |
| `dueDate` | string or null | `YYYY-MM-DD`, a real calendar date. Optional, default `null`. Send `null` to clear it. |
| `createdAt` | string | ISO 8601 UTC, set by the server. Read-only. |

Unknown fields, `id` and `createdAt` in a request body are ignored.

## Endpoints

| Method | Path | Purpose | Success |
|---|---|---|---|
| `GET` | `/health` | Health check and app version (no key needed) | `200` |
| `GET` | `/todos` | List todos. Optional `?done=true\|false` and `?sort=created\|due` | `200` |
| `POST` | `/todos` | Create a todo | `201` |
| `GET` | `/todos/stats` | Counts: total, done, pending, per priority | `200` |
| `DELETE` | `/todos/completed` | Delete all done todos | `200` |
| `GET` | `/todos/:id` | Get one todo | `200` |
| `PATCH` | `/todos/:id` | Update `title`, `done`, `priority` and/or `dueDate` | `200` |
| `PATCH` | `/todos/:id/toggle` | Flip `done` | `200` |
| `DELETE` | `/todos/:id` | Delete one todo | `204` |

List sorting:

- `sort=created` (default): newest first.
- `sort=due`: earliest due date first, todos without a due date last.

## Examples

Set these once in Git Bash:

```bash
B=http://localhost:3000
K='X-API-Key: your-key'
```

Health (no key):

```bash
curl "$B/health"
# {"status":"ok","version":"1.0.0"}
```

Create a todo:

```bash
curl -X POST "$B/todos" -H "$K" -H 'Content-Type: application/json' \
  -d '{"title":"Pay rent","priority":"high","dueDate":"2027-01-01"}'
```

List todos (all, only open ones sorted by due date):

```bash
curl "$B/todos" -H "$K"
curl "$B/todos?done=false&sort=due" -H "$K"
```

Get one todo:

```bash
curl "$B/todos/1" -H "$K"
```

Update a todo:

```bash
curl -X PATCH "$B/todos/1" -H "$K" -H 'Content-Type: application/json' \
  -d '{"done":true,"dueDate":null}'
```

Toggle done:

```bash
curl -X PATCH "$B/todos/1/toggle" -H "$K"
```

Stats:

```bash
curl "$B/todos/stats" -H "$K"
# {"total":3,"done":1,"pending":2,"byPriority":{"low":0,"medium":2,"high":1}}
```

Delete all completed todos:

```bash
curl -X DELETE "$B/todos/completed" -H "$K"
# {"deleted":1}
```

Delete one todo:

```bash
curl -X DELETE "$B/todos/1" -H "$K"
```

## Errors

Every error uses the same body:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "title must be 1-200 characters" } }
```

| Code | Status | When |
|---|---|---|
| `UNAUTHORIZED` | 401 | Missing, empty or wrong `X-API-Key` |
| `INVALID_JSON` | 400 | Request body is not valid JSON |
| `VALIDATION_ERROR` | 400 | A field or query value breaks a rule |
| `INVALID_ID` | 400 | `:id` is not a positive integer (`abc`, `0`, `01`) |
| `NOT_FOUND` | 404 | The todo or the route does not exist |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

## Running tests

```bash
npm test
```

Tests use temporary data files and a fixed test key, so they do not touch `data/todos.json` and need no `API_KEY`.
