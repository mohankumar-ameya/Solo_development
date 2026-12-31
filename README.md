# Todo List REST API

A simple Todo List REST API built with Node.js and Express. Todos are stored in a JSON file; there is no database.

Full spec: [docs/spec-todo-api.md](docs/spec-todo-api.md)

## Run

Requires Node.js 18 or newer.

```bash
npm install
npm start
```

The server listens on `http://localhost:3000`.

| Env var | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Port to listen on |
| `DATA_FILE` | `data/todos.json` | Path of the JSON storage file |

The data file is created on the first write. If it exists but is not a valid JSON array, the server logs an error and exits instead of overwriting it.

## Todo

```json
{
  "id": "3f1c2a9e-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  "title": "Buy milk",
  "done": false,
  "createdAt": "2026-12-31T09:45:00.000Z"
}
```

- `title`: required on create, trimmed, 1–200 characters.
- `done`: boolean, defaults to `false`.
- `id` and `createdAt` are set by the server and cannot be sent.

## Endpoints

| Method | Path | Success | Errors |
|---|---|---|---|
| POST | `/todos` | `201` created todo | `400` |
| GET | `/todos` | `200` all todos, oldest first | — |
| GET | `/todos/:id` | `200` todo | `404` |
| PATCH | `/todos/:id` | `200` updated todo | `400`, `404` |
| DELETE | `/todos/:id` | `204` no body | `404` |

### Examples

Create a todo:

```bash
curl -i -X POST http://localhost:3000/todos -H 'Content-Type: application/json' -d '{"title":"Buy milk"}'
```

List all todos:

```bash
curl -i http://localhost:3000/todos
```

Get one todo:

```bash
curl -i http://localhost:3000/todos/<id>
```

Update a todo (send `title`, `done`, or both):

```bash
curl -i -X PATCH http://localhost:3000/todos/<id> -H 'Content-Type: application/json' -d '{"done":true}'
```

Delete a todo:

```bash
curl -i -X DELETE http://localhost:3000/todos/<id>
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
| 404 | `NOT_FOUND` | Unknown or malformed id, or unknown route |
| 413 | `PAYLOAD_TOO_LARGE` | The body is larger than 100 KB |
| 500 | `INTERNAL_ERROR` | Unexpected server failure |
