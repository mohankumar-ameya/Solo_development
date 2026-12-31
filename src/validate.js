'use strict';

const { validationError } = require('./errors');

const ALLOWED_FIELDS = ['title', 'done'];
const TITLE_MAX = 200;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Counts code points, so an emoji counts as one character, not two.
function characterCount(text) {
  return [...text].length;
}

function checkTitle(title, errors) {
  if (title === undefined || title === null) {
    errors.push({ field: 'title', message: 'title is required' });
  } else if (typeof title !== 'string') {
    errors.push({ field: 'title', message: 'title must be a string' });
  } else if (title.trim().length === 0) {
    errors.push({ field: 'title', message: 'title must not be empty' });
  } else if (characterCount(title.trim()) > TITLE_MAX) {
    errors.push({ field: 'title', message: `title must be at most ${TITLE_MAX} characters` });
  }
}

function checkDone(done, errors) {
  if (typeof done !== 'boolean') {
    errors.push({ field: 'done', message: 'done must be a boolean' });
  }
}

function checkUnknownFields(body, errors) {
  for (const field of Object.keys(body)) {
    if (!ALLOWED_FIELDS.includes(field)) {
      errors.push({ field, message: `${field} is not allowed` });
    }
  }
}

function requireObject(body) {
  if (!isPlainObject(body)) {
    throw validationError([{ field: 'body', message: 'body must be a JSON object' }]);
  }
}

// Returns { title, done } ready to store, or throws a VALIDATION_ERROR.
function validateCreate(body) {
  requireObject(body);
  const errors = [];
  checkTitle(body.title, errors);
  if (body.done !== undefined) checkDone(body.done, errors);
  checkUnknownFields(body, errors);
  if (errors.length) throw validationError(errors);

  return { title: body.title.trim(), done: body.done ?? false };
}

// Returns only the fields to change, or throws a VALIDATION_ERROR.
function validateUpdate(body) {
  requireObject(body);
  const errors = [];
  const hasTitle = Object.hasOwn(body, 'title');
  const hasDone = Object.hasOwn(body, 'done');
  if (hasTitle) checkTitle(body.title, errors);
  if (hasDone) checkDone(body.done, errors);
  checkUnknownFields(body, errors);
  if (!hasTitle && !hasDone && errors.length === 0) {
    errors.push({ field: 'body', message: 'at least one of title, done is required' });
  }
  if (errors.length) throw validationError(errors);

  const changes = {};
  if (hasTitle) changes.title = body.title.trim();
  if (hasDone) changes.done = body.done;
  return changes;
}

module.exports = { validateCreate, validateUpdate };
