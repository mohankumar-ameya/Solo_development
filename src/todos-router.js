'use strict';

const express = require('express');
const { HttpError } = require('./errors');
const { countTodos } = require('./stats');
const { validateId, validateCreate, validatePatch, validateListQuery } = require('./validate');

const parseJson = express.json({ strict: false });

function parseIdParam(req, res, next) {
  req.todoId = validateId(req.params.id);
  next();
}

function findTodoOr404(store, id) {
  const todo = store.findTodo(id);
  if (!todo) throw new HttpError(404, 'NOT_FOUND', `todo ${id} not found`);
  return todo;
}

function requireTodo(store) {
  return (req, res, next) => {
    findTodoOr404(store, req.todoId);
    next();
  };
}

function createTodosRouter(store) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.json(store.listTodos(validateListQuery(req.query)));
  });

  router.post('/', parseJson, (req, res) => {
    const input = validateCreate(req.body);
    res.status(201).json(store.createTodo(input));
  });

  router.get('/stats', (req, res) => {
    res.json(countTodos(store.allTodos()));
  });

  router.delete('/completed', (req, res) => {
    res.json({ deleted: store.deleteCompleted() });
  });

  router.get('/:id', parseIdParam, (req, res) => {
    res.json(findTodoOr404(store, req.todoId));
  });

  router.patch('/:id', parseIdParam, requireTodo(store), parseJson, (req, res) => {
    const changes = validatePatch(req.body);
    res.json(store.updateTodo(req.todoId, changes));
  });

  router.patch('/:id/toggle', parseIdParam, requireTodo(store), (req, res) => {
    const todo = store.findTodo(req.todoId);
    res.json(store.updateTodo(req.todoId, { done: !todo.done }));
  });

  router.delete('/:id', parseIdParam, requireTodo(store), (req, res) => {
    store.deleteTodo(req.todoId);
    res.status(204).end();
  });

  return router;
}

module.exports = { createTodosRouter };
