const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
const PHONE_10_REGEX = /^\d{10}$/;

export function validateEmailInput(email) {
  const trimmed = String(email || '').trim();
  if (!trimmed) return 'Email address is required.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address (e.g. name@company.com).';
  return '';
}

export function validatePhoneInput(phone) {
  const trimmed = String(phone || '').trim();
  if (!trimmed) return '';
  if (!PHONE_10_REGEX.test(trimmed)) return 'Phone number must be exactly 10 digits.';
  return '';
}

export function sanitizePhoneDigits(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 10);
}
