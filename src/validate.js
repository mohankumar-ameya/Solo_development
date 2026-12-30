'use strict';

const { HttpError } = require('./errors');

const ID_PATTERN = /^[1-9][0-9]*$/;
const TITLE_MAX = 200;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PRIORITIES = ['low', 'medium', 'high'];
const DEFAULT_PRIORITY = 'medium';
const SORTS = ['created', 'due'];

function invalid(message) {
  return new HttpError(400, 'VALIDATION_ERROR', message);
}

function hasField(body, field) {
  return Object.prototype.hasOwnProperty.call(body, field);
}

function assertObject(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('body must be a JSON object');
  }
}

function validateTitle(value) {
  if (typeof value !== 'string') throw invalid('title must be a string');
  const title = value.trim();
  const length = [...title].length;
  if (length < 1 || length > TITLE_MAX) {
    throw invalid(`title must be 1-${TITLE_MAX} characters`);
  }
  return title;
}

function validateDone(value) {
  if (typeof value !== 'boolean') throw invalid('done must be a boolean');
  return value;
}

function validatePriority(value) {
  if (!PRIORITIES.includes(value)) {
    throw invalid(`priority must be one of ${PRIORITIES.join(', ')}`);
  }
  return value;
}

function isCalendarDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateDueDate(value) {
  if (value === null) return null;
  if (!isCalendarDate(value)) throw invalid('dueDate must be a valid YYYY-MM-DD date or null');
  return value;
}

function validateId(raw) {
  if (!ID_PATTERN.test(raw)) {
    throw new HttpError(400, 'INVALID_ID', 'id must be a positive integer');
  }
  return Number(raw);
}

function validateCreate(body) {
  assertObject(body);
  if (!hasField(body, 'title')) throw invalid('title is required');
  return {
    title: validateTitle(body.title),
    done: hasField(body, 'done') ? validateDone(body.done) : false,
    priority: hasField(body, 'priority') ? validatePriority(body.priority) : DEFAULT_PRIORITY,
    dueDate: hasField(body, 'dueDate') ? validateDueDate(body.dueDate) : null,
  };
}

function validatePatch(body) {
  assertObject(body);
  const changes = {};
  if (hasField(body, 'title')) changes.title = validateTitle(body.title);
  if (hasField(body, 'done')) changes.done = validateDone(body.done);
  if (hasField(body, 'priority')) changes.priority = validatePriority(body.priority);
  if (hasField(body, 'dueDate')) changes.dueDate = validateDueDate(body.dueDate);
  if (Object.keys(changes).length === 0) {
    throw invalid('body must include title, done, priority or dueDate');
  }
  return changes;
}

function readQueryParam(query, name, allowed) {
  if (!hasField(query, name)) return undefined;
  const value = query[name];
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw invalid(`${name} must be one of ${allowed.join(', ')}`);
  }
  return value;
}

function validateListQuery(query) {
  const done = readQueryParam(query, 'done', ['true', 'false']);
  const sort = readQueryParam(query, 'sort', SORTS);
  return {
    done: done === undefined ? undefined : done === 'true',
    sort: sort ?? 'created',
  };
}

module.exports = { DEFAULT_PRIORITY, validateId, validateCreate, validatePatch, validateListQuery };
