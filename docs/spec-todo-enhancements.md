# Spec: Todo API enhancements (round 2)

- Slug: `todo-enhancements`
- Branch: `feature/todo-enhancements`
- Repo: https://github.com/mohankumar-ameya/Solo_development.git
- Date: 2026-12-30
- Builds on: `docs/spec-todo-api.md`. Everything in that spec stays valid unless this spec changes it. Section 8 lists the changes.

## 1. User story

As the user of the Todo API, I want to filter todos by done, give each todo a priority and an optional due date, sort the list by newest or by due date, and flip done with one call, so that I can manage a longer list. Todos already in my JSON file must keep working.

## 2. Acceptance criteria

1. `GET /todos?done=true` returns only todos with `done: true`. `?done=false` returns only `done: false`. No `done` param returns all.
2. `POST /todos` accepts optional `priority` (`"low"`, `"medium"`, `"high"`, default `"medium"`) and optional `dueDate` (`YYYY-MM-DD`, default `null`). Any other value returns `400 VALIDATION_ERROR`.
3. `PATCH /todos/:id` can change `priority` and `dueDate`. `dueDate: null` clears the due date.
4. `GET /todos` returns todos newest first (by `createdAt`). `GET /todos?sort=due` returns them by `dueDate`, earliest first, todos without a due date last. `done` and `sort` can be combined.
5. `PATCH /todos/:id/toggle` flips `done` and returns `200` with the updated todo. Malformed id → `400 INVALID_ID`. Unknown id → `404 NOT_FOUND`.
6. A data file written by round 1 (todos without `priority` / `dueDate`) loads without error. Those todos are returned with `priority: "medium"` and `dueDate: null`.
7. Bad query values (`?done=yes`, `?sort=foo`) return `400 VALIDATION_ERROR`.

## 3. Data model

### Todo (changes in bold)

| Field | Type | Rules |
|---|---|---|
| `id` | integer | Unchanged. |
| `title` | string | Unchanged. |
| `done` | boolean | Unchanged. |
| **`priority`** | string | One of `"low"`, `"medium"`, `"high"`. Exact, lowercase, case-sensitive. Optional on create, default `"medium"`. Never `null`. Read-write. |
| **`dueDate`** | string or `null` | Calendar date `YYYY-MM-DD`, or `null`. Optional on create, default `null`. Read-write. `null` clears it. |
| `createdAt` | string | Unchanged. |

Every todo in every response always has all six keys. A todo with no due date has `"dueDate": null` (the key is not omitted).

### dueDate validation

Valid when all are true:
1. It is a string matching `^\d{4}-\d{2}-\d{2}$`.
2. It is a real calendar date: month 01–12, day valid for that month and year (leap years included).

Check 2 by round-trip: `new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s`.

| Input | Result |
|---|---|
| `"2026-12-31"` | valid |
| `"2028-02-29"` | valid (leap year) |
| `"2026-02-29"`, `"2026-02-30"`, `"2026-13-01"`, `"2026-00-10"` | 400 |
| `"2026-1-5"`, `"20261231"`, `"31-12-2026"` | 400 (wrong format) |
| `"2026-12-31T10:00:00Z"` | 400 (datetime not accepted) |
| `""`, `123`, `true`, `{}` | 400 |
| `null` | valid, means "no due date" |
| A past date | valid (no rule against past dates) |

Why date only: a due date is a day. A datetime brings time zones into sorting and display, and you did not ask for a time.

### Storage file

- Format unchanged: `{ "nextId": n, "todos": [ ... ] }`. New todos are written with `priority` and `dueDate`.
- **Old todos (no migration step):** on load, a todo missing `priority` gets `"medium"`, and a todo missing `dueDate` gets `null`. This happens in memory. The file is not rewritten at startup. The filled-in values are written to the file the next time any write happens (create, patch, toggle, delete).
- Reason: no startup write means a read-only start cannot damage the file, and the result is the same.

## 4. API contract

Only new or changed behaviour is listed. All error bodies use the round-1 shape `{"error":{"code","message"}}`.

### Shared validation rules (added)

| Rule | Result |
|---|---|
| `priority` present but not exactly `"low"`, `"medium"` or `"high"` (incl. `"High"`, `"urgent"`, `""`, `null`, `1`) | `400 VALIDATION_ERROR` |
| `dueDate` present and not `null` and not a valid date (section 3) | `400 VALIDATION_ERROR` |
| Query `done` present and not exactly `true` or `false` (incl. `yes`, `1`, `TRUE`, empty `?done=`) | `400 VALIDATION_ERROR` |
| Query `sort` present and not exactly `created` or `due` (incl. empty `?sort=`) | `400 VALIDATION_ERROR` |
| Query param repeated (`?done=true&done=false`) | `400 VALIDATION_ERROR` |
| Unknown query params (`?page=2`) | Ignored |

### `GET /todos` — list (changed)

Query params (both optional, combinable):

| Param | Values | Effect |
|---|---|---|
| `done` | `true`, `false` | Keep only todos with that `done` value. |
| `sort` | `created` (default), `due` | Sort order, see below. |

Filter first, then sort.

**`sort=created` (default):** `createdAt` descending (newest first). Tie-break: `id` descending.

**`sort=due`:**
1. Todos with a `dueDate` first, `dueDate` ascending (earliest first).
2. Then todos with `dueDate: null`.
3. Tie-break inside both groups: `createdAt` descending, then `id` descending.

`dueDate` and `createdAt` are fixed-format strings, so plain string comparison gives the correct order.

Responses:
- `200` — array (may be `[]`).
- `400 VALIDATION_ERROR` — bad `done` or `sort`.

### `POST /todos` — create (changed)

Request:
```json
{ "title": "Pay rent", "priority": "high", "dueDate": "2027-01-01" }
```

`201` response:
```json
{ "id": 4, "title": "Pay rent", "done": false, "priority": "high", "dueDate": "2027-01-01", "createdAt": "2026-12-30T10:15:00.000Z" }
```

- `priority` absent → `"medium"`. `dueDate` absent or `null` → `null`.

### `PATCH /todos/:id` — update (changed)

- Accepts any subset of `title`, `done`, `priority`, `dueDate`. At least one must be present, else `400 VALIDATION_ERROR`.
- `"dueDate": null` sets it to `null`.
- `"priority": null` → `400` (priority cannot be empty).
- Check order unchanged: id format → 404 → JSON parse → body rules.

### `PATCH /todos/:id/toggle` — new

- No request body needed. **Any body is ignored and is not parsed**, so a malformed JSON body still gives `200`.
- Sets `done = !done`, saves, returns `200` with the full todo. No other field changes.
- Check order: id format → `400 INVALID_ID`, then existence → `404 NOT_FOUND`.
- Other methods on `/todos/:id/toggle` (`GET`, `POST`, `PUT`, `DELETE`) → `404 NOT_FOUND` (same as the round-1 unknown-route rule).

## 5. Edge cases

1. **Round-1 file** — start the server on a file with `{"nextId":3,"todos":[{"id":1,"title":"a","done":false,"createdAt":"…"}]}`. `GET /todos/1` → `priority: "medium"`, `dueDate: null`. File on disk is unchanged until the next write.
2. **Same createdAt** — two todos with the same `createdAt` (same ms): the higher `id` comes first in the default sort.
3. **sort=due with all nulls** — result equals the default order (all in the null group, tie-break by `createdAt` desc, `id` desc).
4. **Filter returns nothing** — `?done=true` when no todo is done → `200 []`.
5. **Clear due date** — PATCH `{"dueDate": null}` → `200`, `dueDate: null`. The todo moves to the end of `?sort=due`.
6. **Case** — `"priority": "High"` → 400. `?done=True` → 400. `?sort=DUE` → 400.
7. **Toggle twice** — the todo returns to its original `done` value. `createdAt`, `priority`, `dueDate`, `title` do not change.
8. **Toggle with junk body** — `PATCH /todos/1/toggle` with body `{bad` → `200` (body ignored).
9. **Invalid calendar dates** — `2026-02-29` and `2026-04-31` → 400. `2028-02-29` → 201.

## 6. Non-goals

- Filtering by priority or due date. Sorting by priority.
- Sort direction param (`order=asc`). Each sort has one fixed direction.
- Due times or time zones.
- Overdue flags, reminders.
- Rewriting or migrating the data file at startup.
- Pagination (still out of scope).

## 7. Tech choices

| Choice | Reason |
|---|---|
| No new dependencies | Enum check, regex and a `Date` round-trip cover all rules. |
| Normalize old todos in `store.js` on load | One place fills defaults, so routes never see a todo without `priority` / `dueDate`. |
| Query validation in `validate.js` (`validateListQuery`) | Keeps all 400 rules in one module, same as round 1. |
| Register `/todos/:id/toggle` without the JSON body parser | This is how "body is ignored" stays true for malformed JSON. |
| Tests: Vitest + supertest, temp `TODOS_FILE` per test | Same as round 1. |

## 8. Changes to the round-1 spec

| Round-1 item | Now |
|---|---|
| AC3: list sorted by `id` ascending | List sorted by `createdAt` descending by default. Requested by the user. Update the round-1 test for AC3. |
| Non-goal: filtering, sorting options | `done` filter and `sort` param are now in scope. Others stay out. |
| Todo has 4 fields | Todo has 6 fields. Existing tests that compare whole todo objects need `priority` and `dueDate`. |

"Backwards compatible" in this round means: **old data loads and works**. It does not mean the list order stays the same.

## 9. Tasks

Each task is 1–3 hours. Commit and push after each.

| # | Task | Done when |
|---|---|---|
| 1 | Data model: `priority` and `dueDate` in create/patch validation (enum, date regex + round-trip, `null` rules). Normalize old todos on load in `store.js`. | AC2, AC3, AC6 pass by curl. Edge cases 1, 5, 6 (priority), 9 behave as specified. Round-1 tests updated for 6-field todos and still pass. |
| 2 | List: `done` filter, `sort=created|due`, query validation, tie-breaks. Update round-1 AC3 test. | AC1, AC4, AC7 pass. Edge cases 2, 3, 4, 6 (query) behave as specified. |
| 3 | `PATCH /todos/:id/toggle`, body not parsed. | AC5 passes. Edge cases 7, 8 behave as specified. |
| 4 | Vitest tests for every new AC and edge case. | `npm test` passes. Then hand off to @QA Engineer. |
