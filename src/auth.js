'use strict';

const crypto = require('crypto');
const { HttpError } = require('./errors');

function unauthorized() {
  // Same message for a missing and a wrong key, so callers cannot tell which.
  return new HttpError(401, 'UNAUTHORIZED', 'missing or invalid API key');
}

function keysMatch(received, expected) {
  const a = Buffer.from(received, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Rejects every request that does not carry the exact key in X-API-Key.
// Never logs the expected key or the received header.
function requireApiKey(expectedKey) {
  if (!expectedKey) throw new Error('API_KEY is required');
  return (req, res, next) => {
    const received = req.get('X-API-Key');
    if (typeof received === 'string' && keysMatch(received, expectedKey)) return next();
    return next(unauthorized());
  };
}

module.exports = { requireApiKey };
