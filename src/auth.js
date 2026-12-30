'use strict';

const crypto = require('crypto');
const { HttpError } = require('./errors');

function hashKey(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function isMatchingKey(received, expectedHash) {
  if (typeof received !== 'string' || received.trim() === '') return false;
  return crypto.timingSafeEqual(hashKey(received), expectedHash);
}

function requireApiKey(apiKey) {
  if (typeof apiKey !== 'string' || apiKey.trim() === '') {
    throw new Error('requireApiKey needs a non-empty API key');
  }
  const expectedHash = hashKey(apiKey);
  return (req, res, next) => {
    if (!isMatchingKey(req.get('X-API-Key'), expectedHash)) {
      return next(new HttpError(401, 'UNAUTHORIZED', 'missing or invalid API key'));
    }
    return next();
  };
}

module.exports = { requireApiKey };
