const env = require('../config/env');

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.isOperational ? err.message : 'Something went wrong. Please try again.';
  let code = err.code || 'INTERNAL_ERROR';

  if (err.code === 11000) {
    const keyField = Object.keys(err.keyPattern || {})[0];
    if (keyField === 'email') {
      statusCode = 409;
      message = 'An account with this email address already exists.';
      code = 'EMAIL_ALREADY_EXISTS';
    } else if (keyField === 'employeeCode' || keyField === 'adminCode') {
      statusCode = 409;
      message = 'Could not assign a unique ID. Please try again.';
      code = 'DUPLICATE_CODE';
    } else {
      console.error('[DBDuplicateKey]', err.message);
      statusCode = 500;
      message = 'Unable to save this record right now. Please try again.';
      code = 'INTERNAL_ERROR';
    }
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
    code = 'VALIDATION_ERROR';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid record identifier.';
    code = 'INVALID_ID';
  }

  if (statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error('[ServerError]', err);
  }

  res.status(statusCode).json({
    ok: false,
    code,
    message,
  });
}

module.exports = { errorHandler };
