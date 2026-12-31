# Spec: Todo API — Round 2 (filter, priority, due date, sort, toggle)

Branch: `todo-api-fresh` · Repo: https://github.com/mohankumar-ameya/Solo_development.git · Folder: `F:\Solo_development`
Base spec: [spec-todo-api.md](spec-todo-api.md). Everything there still holds unless this file changes it.

## 1. What the user wants

- Filter the list with `?done=true` or `?done=false`.
- A `priority` field: `low`, `medium` or `high`. Default `medium`. Anything else is rejected.
- An optional due date. Invalid dates are rejected.
- List is newest first by default. `?sort=due` sorts by due date.
- `PATCH /todos/:id/toggle` flips the `done` flag.
- Todos saved before this round (no `priority`, no due date) still load and work.

## 2. Done when

- [ ] All base-spec behaviour still works, except list order (now newest first, section 5).
- [ ] New fields, query parameters and the toggle endpoint behave as in sections 3–6.
- [ ] A data file written by round 1 code loads without error, and its todos read back with `priority: "medium"` and `dueDate: null`.
- [ ] Every case in the QA test plan passes when run by TestRunner.

## 3. Data model changes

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

| Field | Type | Rules |
|---|---|---|
| `priority` | string | One of `low`, `medium`, `high`. Exact lowercase match: `"High"`, `" high"`, `null`, `1` → 400. Optional on create, default `medium`. |
| `dueDate` | string or `null` | Calendar date only, format `YYYY-MM-DD`. Must be a real date: `2027-02-30`, `2027-13-01`, `2027-1-5`, `2027-01-15T10:00:00Z` → 400. Optional on create, default `null`. `null` on create or PATCH = no due date (PATCH with `null` clears it). Past dates are allowed. |

Every todo in every response always has both keys (`priority`, `dueDate`), never missing.

Why date only: a due date is a day, not a moment; it avoids time-zone questions. Validate with a regex for the shape plus a round-trip check (`new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s`) to reject impossible days.

## 4. Old data (backward compatibility)

- On load, the store fills missing fields: `priority` missing → `"medium"`, `dueDate` missing → `null`.
- Defaults are applied in `load()`, so every response includes them, and the next save writes them back to the file. No separate migration step, no startup rewrite.
- A todo with an invalid stored `priority`/`dueDate` is not expected (only the API writes the file); no special handling.

## 5. API changes

| Method | Path | Change |
|---|---|---|
| POST | `/todos` | Accepts optional `priority` and `dueDate`. Allowed fields are now `title`, `done`, `priority`, `dueDate`. |
| PATCH | `/todos/:id` | Accepts `priority` and `dueDate` too. "At least one of" now covers all four fields. |
| GET | `/todos` | New query parameters `done` and `sort`. Default order changes to newest first. |
| PATCH | `/todos/:id/toggle` | New. Sets `done = !done`. `200` + updated todo. Unknown/malformed id → `404`. |

### GET /todos query parameters

| Param | Allowed values | Invalid value |
|---|---|---|
| `done` | `true`, `false` (exact, lowercase) | `400 VALIDATION_ERROR`, `details[].field = "done"`. Examples: `yes`, `TRUE`, `1`, empty `?done=`. |
| `sort` | `created` (default), `due` | `400 VALIDATION_ERROR`, `details[].field = "sort"`. Examples: `foo`, `DUE`, empty `?sort=`. |

- Repeated param (`?done=true&done=false`) → 400 for that field.
- Unknown query parameters (e.g. `?page=2`) are ignored.
- `done` and `sort` combine: filter first, then sort.
- If both params are invalid, `details` lists both.

### Sort order

- `sort=created` (default): `createdAt` descending (newest first). Equal `createdAt`: the one stored later comes first.
- `sort=due`: `dueDate` ascending (soonest first). Todos with `dueDate: null` come last. Equal `dueDate` (including all the nulls): `createdAt` descending, as in the default.

### Toggle

- The content of a valid JSON body is ignored (any fields, any value, or no body). No field validation.
- Global body parsing still applies, like every other route: malformed JSON → `400 INVALID_JSON`, body over 100 KB → `413 PAYLOAD_TOO_LARGE`.
- Path is matched before `/:id`, so `PATCH /todos/<id>/toggle` never hits the normal PATCH handler.
- Goes through the store write queue like any other write.

## 6. Validation summary (additions)

- `priority` and `dueDate` follow the same rules on POST and PATCH; `details` lists every broken field, as in the base spec.
- Id check still comes first on PATCH: unknown id with a bad body → 404.

## 7. Technology choices

| Choice | Reason |
|---|---|
| `YYYY-MM-DD` date string, hand-validated | Matches "due date"; no time zones; no date library needed. |
| Defaults filled in `store.load()` | One place handles old data; responses and the file converge without a migration script. |
| Strict query values (400) | Matches the strict body rules of round 1; a typo like `?done=yes` should not silently return the full list. |

## 8. Out of scope

Filtering by priority or due date, sorting by priority, `?order=asc|desc`, overdue flags, time-of-day on due dates, reminders, pagination, search, `PUT`.

## 9. Tasks

1. Store: fill `priority`/`dueDate` defaults in `load()`.
2. Validation: `priority` and `dueDate` on create and update; query validation for `done` and `sort`.
3. Routes: create/update accept new fields; `GET /todos` filter + sort (new default order); `PATCH /todos/:id/toggle`.
4. README: new fields, query parameters, toggle, one curl example each; note the new default order.
