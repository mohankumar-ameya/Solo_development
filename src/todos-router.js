'use strict';

const crypto = require('crypto');
const express = require('express');
const store = require('./store');
const { notFound } = require('./errors');
const { validateCreate, validateUpdate, validateListQuery } = require('./validate');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const router = express.Router();

// Express 4 does not forward rejected promises to error middleware.
function handle(fn) {
  return (req, res, next) => fn(req, res).catch(next);
}

function todoNotFound(id) {
  return notFound(`todo ${id} not found`);
}

// Returns the index of the todo, or throws NOT_FOUND. A malformed id is
// treated as unknown, not as a bad request.
function findIndex(todos, id) {
  const index = UUID_PATTERN.test(id) ? todos.findIndex((todo) => todo.id === id) : -1;
  if (index === -1) throw todoNotFound(id);
  return index;
}

router.post('/', handle(async (req, res) => {
  const fields = validateCreate(req.body);
  const todo = {
    id: crypto.randomUUID(),
    title: fields.title,
    done: fields.done,
    priority: fields.priority,
    dueDate: fields.dueDate,
    createdAt: new Date().toISOString(),
  };
  await store.update((todos) => {
    todos.push(todo);
  });
  res.status(201).json(todo);
}));

// Newest first; on equal createdAt, the one stored later comes first.
function byCreatedDesc(a, b) {
  return b.todo.createdAt.localeCompare(a.todo.createdAt) || b.index - a.index;
}

// Soonest due first, no due date last, then newest first.
function byDueAsc(a, b) {
  const aDue = a.todo.dueDate;
  const bDue = b.todo.dueDate;
  if (aDue !== bDue) {
    if (aDue === null) return 1;
    if (bDue === null) return -1;
    return aDue.localeCompare(bDue);
  }
  return byCreatedDesc(a, b);
}

router.get('/', handle(async (req, res) => {
  const { done, sort } = validateListQuery(req.query);
  const todos = await store.read();
  const result = todos
    .map((todo, index) => ({ todo, index }))
    .filter(({ todo }) => done === undefined || todo.done === done)
    .sort(sort === 'due' ? byDueAsc : byCreatedDesc)
    .map(({ todo }) => todo);
  res.json(result);
}));

// Registered before GET /:id so "stats" is not treated as an id.
router.get('/stats', handle(async (req, res) => {
  const todos = await store.read();
  const stats = { total: todos.length, done: 0, pending: 0, byPriority: { low: 0, medium: 0, high: 0 } };
  for (const todo of todos) {
    if (todo.done) stats.done += 1;
    else stats.pending += 1;
    stats.byPriority[todo.priority] += 1;
  }
  res.json(stats);
}));

router.get('/:id', handle(async (req, res) => {
  const todos = await store.read();
  res.json(todos[findIndex(todos, req.params.id)]);
}));

// Registered before PATCH /:id. The request body is ignored.
router.patch('/:id/toggle', handle(async (req, res) => {
  const todo = await store.update((todos) => {
    const index = findIndex(todos, req.params.id);
    todos[index].done = !todos[index].done;
    return todos[index];
  });
  res.json(todo);
}));

router.patch('/:id', handle(async (req, res) => {
  const todo = await store.update((todos) => {
    const index = findIndex(todos, req.params.id);
    // Id check comes first: an unknown id with a bad body is a 404.
    Object.assign(todos[index], validateUpdate(req.body));
    return todos[index];
  });
  res.json(todo);
}));

// Registered before DELETE /:id so "completed" is not treated as an id.
// The request body is ignored.
router.delete('/completed', handle(async (req, res) => {
  const deleted = await store.update((todos) => {
    const before = todos.length;
    const open = todos.filter((todo) => !todo.done);
    todos.splice(0, todos.length, ...open);
    return before - open.length;
  });
  res.json({ deleted });
}));

router.delete('/:id', handle(async (req, res) => {
  await store.update((todos) => {
    todos.splice(findIndex(todos, req.params.id), 1);
  });
  res.status(204).end();
}));

module.exports = router;
