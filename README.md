# Todo List REST API

A simple Todo List REST API built with Node.js and Express. Todos are stored in a JSON file; there is no database.

Specs: [base](docs/spec-todo-api.md), [round 2](docs/spec-todo-round-2.md), [round 3: auth](docs/spec-todo-auth.md)

## Run

Requires Node.js 18 or newer.

```bash
npm install
export API_KEY='choose-a-long-random-key'
npm start
```

The server listens on `http://localhost:3000`. It refuses to start without `API_KEY`.

| Env var | Default | Purpose |
|---|---|---|
| `API_KEY` | none (required) | The key every request must send in `X-API-Key` |
| `PORT` | `3000` | Port to listen on |
| `DATA_FILE` | `data/todos.json` | Path of the JSON storage file |

The data file is created on the first write. If it exists but is not a valid JSON array, the server logs an error and exits instead of overwriting it.

## Authentication

Every request must send the key in the `X-API-Key` header. A missing or wrong key returns `401 UNAUTHORIZED`, before any other check. There are no public endpoints. The examples below assume the key is in your shell as `API_KEY`.

## Todo

```json
{
  "id": "3f1c2a9e-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  "title": "Buy milk",
  "done": false,
  "priority": "medium",
  "dueDate": "2027-01-15",
  "createdAt": "2026-12-31T09:45:00.000Z"
}
```

- `title`: required on create, trimmed, 1–200 characters (an emoji counts as one).
- `done`: boolean, defaults to `false`.
- `priority`: `low`, `medium` or `high` (exact lowercase), defaults to `medium`.
- `dueDate`: a real calendar date as `YYYY-MM-DD`, or `null` for no due date. Defaults to `null`. Past dates are allowed.
- `id` and `createdAt` are set by the server and cannot be sent.

Todos saved before `priority` and `dueDate` existed still load. They read back with `priority: "medium"` and `dueDate: null`, and the next write saves those values to the file.

## Endpoints

| Method | Path | Success | Errors |
|---|---|---|---|
| POST | `/todos` | `201` created todo | `400` |
| GET | `/todos` | `200` todos, newest first by default | `400` |
| GET | `/todos/:id` | `200` todo | `404` |
| PATCH | `/todos/:id` | `200` updated todo | `400`, `404` |
| PATCH | `/todos/:id/toggle` | `200` todo with `done` flipped | `400`, `404` |
| GET | `/todos/stats` | `200` counts (see below) | — |
| DELETE | `/todos/completed` | `200` `{ "deleted": n }` | — |
| DELETE | `/todos/:id` | `204` no body | `404` |

All endpoints can also return `401` (missing or wrong key).

### Stats

```json
{ "total": 5, "done": 2, "pending": 3, "byPriority": { "low": 1, "medium": 3, "high": 1 } }
```

`byPriority` counts all todos and always has all three keys.

### List query parameters

| Param | Values | Effect |
|---|---|---|
| `done` | `true`, `false` | Only todos with that `done` value |
| `sort` | `created` (default), `due` | `created`: newest first. `due`: soonest due date first, todos without a due date last |

Values are exact and lowercase; anything else returns `400`. Unknown parameters are ignored. `done` and `sort` can be combined.

The default order changed from oldest first to newest first in round 2.

### Examples

Create a todo:

```bash
curl -i -H "X-API-Key: $API_KEY" -X POST http://localhost:3000/todos -H 'Content-Type: application/json' -d '{"title":"Buy milk"}'
```

Create a todo with priority and due date:

```bash
curl -i -H "X-API-Key: $API_KEY" -X POST http://localhost:3000/todos -H 'Content-Type: application/json' -d '{"title":"Pay rent","priority":"high","dueDate":"2027-01-31"}'
```

List all todos (newest first):

```bash
curl -i -H "X-API-Key: $API_KEY" http://localhost:3000/todos
```

List open todos only:

```bash
curl -i -H "X-API-Key: $API_KEY" 'http://localhost:3000/todos?done=false'
```

List todos by due date:

```bash
curl -i -H "X-API-Key: $API_KEY" 'http://localhost:3000/todos?sort=due'
```

Get one todo:

```bash
curl -i -H "X-API-Key: $API_KEY" http://localhost:3000/todos/<id>
```

Update a todo (send any of `title`, `done`, `priority`, `dueDate`):

```bash
curl -i -H "X-API-Key: $API_KEY" -X PATCH http://localhost:3000/todos/<id> -H 'Content-Type: application/json' -d '{"done":true}'
```

Clear a due date:

```bash
curl -i -H "X-API-Key: $API_KEY" -X PATCH http://localhost:3000/todos/<id> -H 'Content-Type: application/json' -d '{"dueDate":null}'
```

Toggle done (any request body is ignored):

```bash
curl -i -H "X-API-Key: $API_KEY" -X PATCH http://localhost:3000/todos/<id>/toggle
```

Delete a todo:

```bash
curl -i -H "X-API-Key: $API_KEY" -X DELETE http://localhost:3000/todos/<id>
```

Get stats:

```bash
curl -i -H "X-API-Key: $API_KEY" http://localhost:3000/todos/stats
```

Delete all done todos:

```bash
curl -i -H "X-API-Key: $API_KEY" -X DELETE http://localhost:3000/todos/completed
```

## Errors

Every error uses the same shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "title is required", "details": [ { "field": "title", "message": "title is required" } ] } }
```

| Status | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | A field rule is broken; `details` lists every broken field |
| 400 | `INVALID_JSON` | The body is not valid JSON |
| 401 | `UNAUTHORIZED` | Missing or wrong `X-API-Key` |
| 404 | `NOT_FOUND` | Unknown or malformed id, or unknown route |
| 413 | `PAYLOAD_TOO_LARGE` | The body is larger than 100 KB |
| 500 | `INTERNAL_ERROR` | Unexpected server failure |
