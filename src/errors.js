'use strict';

class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function notFound(message = 'resource not found') {
  return new HttpError(404, 'NOT_FOUND', message);
}

function validationError(details) {
  return new HttpError(400, 'VALIDATION_ERROR', details[0].message, details);
}

function sendError(res, status, code, message, details) {
  const error = { code, message };
  if (details) error.details = details;
  res.status(status).json({ error });
}

function notFoundHandler(req, res) {
  sendError(res, 404, 'NOT_FOUND', `route ${req.method} ${req.path} not found`);
}

// Express identifies error middleware by its four parameters.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'request body is not valid JSON');
  }
  if (err.type === 'entity.too.large') {
    return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'request body must be at most 100 KB');
  }
  if (err instanceof HttpError) {
    return sendError(res, err.status, err.code, err.message, err.details);
  }

  console.error(err);
  return sendError(res, 500, 'INTERNAL_ERROR', 'internal server error');
}

module.exports = { HttpError, notFound, validationError, notFoundHandler, errorHandler };
