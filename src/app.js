'use strict';

const express = require('express');
const todosRouter = require('./todos-router');
const { notFoundHandler, errorHandler } = require('./errors');

const app = express();

// strict: false lets non-object bodies (e.g. a string) reach validation
// and get a VALIDATION_ERROR instead of INVALID_JSON.
app.use(express.json({ strict: false }));
app.use('/todos', todosRouter);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
