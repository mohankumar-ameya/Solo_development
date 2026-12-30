'use strict';

const express = require('express');
const { HttpError } = require('./errors');
const { validateId, validateCreate } = require('./validate');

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

function createTodosRouter(store) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.json(store.listTodos());
  });

  router.post('/', parseJson, (req, res) => {
    const input = validateCreate(req.body);
    res.status(201).json(store.createTodo(input));
  });

  router.get('/:id', parseIdParam, (req, res) => {
    res.json(findTodoOr404(store, req.todoId));
  });

  return router;
}

module.exports = { createTodosRouter };
