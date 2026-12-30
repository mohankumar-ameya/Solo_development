'use strict';

const express = require('express');
const { createStore } = require('./store');
const { HttpError, sendError } = require('./errors');

function handleNotFound(req, res) {
  sendError(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`);
}

function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    return sendError(res, err.status, err.code, err.message);
  }
  console.error(err);
  return sendError(res, 500, 'INTERNAL_ERROR', 'Internal server error');
}

function createApp({ file }) {
  const store = createStore(file);
  const app = express();

  app.use(express.json());

  app.get('/todos', (req, res) => {
    res.json(store.listTodos());
  });

  app.use(handleNotFound);
  app.use(handleError);
  return app;
}

module.exports = { createApp };
