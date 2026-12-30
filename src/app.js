'use strict';

const express = require('express');
const { createStore } = require('./store');
const { createTodosRouter } = require('./todos-router');
const { requireApiKey } = require('./auth');
const { handleHealth } = require('./health');
const { HttpError, sendError } = require('./errors');

function handleNotFound(req, res) {
  sendError(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`);
}

function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    return sendError(res, err.status, err.code, err.message);
  }
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'request body is not valid JSON');
  }
  if (err.type && err.status >= 400 && err.status < 500) {
    return sendError(res, err.status, 'VALIDATION_ERROR', err.message);
  }
  console.error(err);
  return sendError(res, 500, 'INTERNAL_ERROR', 'Internal server error');
}

function createApp({ file, apiKey }) {
  const store = createStore(file);
  const app = express();

  app.get('/health', handleHealth);
  app.use(requireApiKey(apiKey));
  app.use('/todos', createTodosRouter(store));
  app.use(handleNotFound);
  app.use(handleError);
  return app;
}

module.exports = { createApp };
