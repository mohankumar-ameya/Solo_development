'use strict';

const crypto = require('crypto');
const express = require('express');
const store = require('./store');
const { notFound } = require('./errors');
const { validateCreate, validateUpdate } = require('./validate');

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
    createdAt: new Date().toISOString(),
  };
  await store.update((todos) => {
    todos.push(todo);
  });
  res.status(201).json(todo);
}));

router.get('/', handle(async (req, res) => {
  const todos = await store.read();
  todos.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  res.json(todos);
}));

router.get('/:id', handle(async (req, res) => {
  const todos = await store.read();
  res.json(todos[findIndex(todos, req.params.id)]);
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

router.delete('/:id', handle(async (req, res) => {
  await store.update((todos) => {
    todos.splice(findIndex(todos, req.params.id), 1);
  });
  res.status(204).end();
}));

module.exports = router;
