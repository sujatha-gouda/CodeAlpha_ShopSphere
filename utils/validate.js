// Small reusable validation helpers — no external library needed
// for the scope of this project.

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function isValidEmail(value) {
  // Simple, deliberately not RFC-perfect — good enough to catch
  // obvious typos without rejecting real addresses.
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isNonEmptyString(value, maxLength = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

module.exports = { isPositiveInteger, isValidEmail, isNonEmptyString };
