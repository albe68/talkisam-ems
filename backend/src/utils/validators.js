const AppError = require('./AppError');

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
const PHONE_10_REGEX = /^\d{10}$/;

function normalizeAndValidateEmail(email) {
  const normalized = String(email || '').toLowerCase().trim();
  if (!normalized) {
    throw new AppError(400, 'Email address is required.', 'MISSING_EMAIL');
  }
  if (!EMAIL_REGEX.test(normalized)) {
    throw new AppError(400, 'Please provide a valid email address.', 'INVALID_EMAIL');
  }
  return normalized;
}

function validatePhone10(phone) {
  const trimmed = String(phone ?? '').trim();
  if (!trimmed) {
    return '';
  }
  if (!PHONE_10_REGEX.test(trimmed)) {
    throw new AppError(400, 'Phone number must be exactly 10 digits.', 'INVALID_PHONE');
  }
  return trimmed;
}

module.exports = {
  normalizeAndValidateEmail,
  validatePhone10,
};
