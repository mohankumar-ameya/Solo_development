'use strict';

const { HttpError } = require('./errors');

const ID_PATTERN = /^[1-9][0-9]*$/;
const TITLE_MAX = 200;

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
  };
}

function validatePatch(body) {
  assertObject(body);
  const changes = {};
  if (hasField(body, 'title')) changes.title = validateTitle(body.title);
  if (hasField(body, 'done')) changes.done = validateDone(body.done);
  if (Object.keys(changes).length === 0) {
    throw invalid('body must include title or done');
  }
  return changes;
}

module.exports = { validateId, validateCreate, validatePatch };
