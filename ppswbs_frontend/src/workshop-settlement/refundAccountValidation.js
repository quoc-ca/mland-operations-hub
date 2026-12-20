const ACCOUNT_DIGITS_RE = /^\d{1,32}$/;
const HOLDER_ASCII_RE = /^[A-Za-z ]+$/;

/**
 * Strips non-digit characters for bank account number input (digits 0-9 only, max 32).
 */
export function sanitizeAccountNumber(raw) {
  const input = String(raw ?? '');
  const value = input.replace(/\D+/g, '').slice(0, 32);
  const rejected = /[^\d]/.test(input);
  return { value, rejected };
}

/**
 * Strips non-ASCII-letter characters for bank account holder name input (A-Z, a-z, spaces only, max 128).
 */
export function sanitizeHolderName(raw) {
  const input = String(raw ?? '');
  const value = input.replace(/[^A-Za-z ]+/g, '').toUpperCase().slice(0, 128);
  const rejected = /[^A-Za-z ]/.test(input);
  return { value, rejected };
}

export function isValidAccountNumber(value) {
  const trimmed = String(value ?? '').trim();
  return ACCOUNT_DIGITS_RE.test(trimmed);
}

export function isValidHolderName(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed.length > 0 && HOLDER_ASCII_RE.test(trimmed);
}
