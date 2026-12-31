'use strict';

const { validationError } = require('./errors');

const ALLOWED_FIELDS = ['title', 'done', 'priority', 'dueDate'];
const TITLE_MAX = 200;
const PRIORITIES = ['low', 'medium', 'high'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SORTS = ['created', 'due'];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Counts code points, so an emoji counts as one character, not two.
function characterCount(text) {
  return [...text].length;
}

// True for a real calendar day in YYYY-MM-DD form (rejects 2027-02-30).
function isCalendarDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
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

function checkPriority(priority, errors) {
  if (!PRIORITIES.includes(priority)) {
    errors.push({ field: 'priority', message: `priority must be one of ${PRIORITIES.join(', ')}` });
  }
}

function checkDueDate(dueDate, errors) {
  if (dueDate !== null && !isCalendarDate(dueDate)) {
    errors.push({ field: 'dueDate', message: 'dueDate must be a real date in YYYY-MM-DD format, or null' });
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

// Checks every field present in the body except title.
function checkOptionalFields(body, errors) {
  if (Object.hasOwn(body, 'done')) checkDone(body.done, errors);
  if (Object.hasOwn(body, 'priority')) checkPriority(body.priority, errors);
  if (Object.hasOwn(body, 'dueDate')) checkDueDate(body.dueDate, errors);
}

// Returns the new todo's fields ready to store, or throws a VALIDATION_ERROR.
function validateCreate(body) {
  requireObject(body);
  const errors = [];
  checkTitle(body.title, errors);
  checkOptionalFields(body, errors);
  checkUnknownFields(body, errors);
  if (errors.length) throw validationError(errors);

  return {
    title: body.title.trim(),
    done: body.done ?? false,
    priority: body.priority ?? 'medium',
    dueDate: body.dueDate ?? null,
  };
}

// Returns only the fields to change, or throws a VALIDATION_ERROR.
function validateUpdate(body) {
  requireObject(body);
  const errors = [];
  const sent = ALLOWED_FIELDS.filter((field) => Object.hasOwn(body, field));
  if (sent.includes('title')) checkTitle(body.title, errors);
  checkOptionalFields(body, errors);
  checkUnknownFields(body, errors);
  if (sent.length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: `at least one of ${ALLOWED_FIELDS.join(', ')} is required` });
  }
  if (errors.length) throw validationError(errors);

  const changes = {};
  for (const field of sent) changes[field] = body[field];
  if (sent.includes('title')) changes.title = body.title.trim();
  return changes;
}

// Returns { done, sort } for GET /todos; done is undefined when not filtering.
function validateListQuery(query) {
  const errors = [];
  let done;
  if (query.done !== undefined) {
    if (query.done === 'true' || query.done === 'false') {
      done = query.done === 'true';
    } else {
      errors.push({ field: 'done', message: 'done must be true or false' });
    }
  }
  const sort = query.sort ?? 'created';
  if (!SORTS.includes(sort)) {
    errors.push({ field: 'sort', message: `sort must be one of ${SORTS.join(', ')}` });
  }
  if (errors.length) throw validationError(errors);

  return { done, sort };
}

module.exports = { validateCreate, validateUpdate, validateListQuery };
