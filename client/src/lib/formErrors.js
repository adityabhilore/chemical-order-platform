// Puts errors returned by the API next to the right form field.
// The server validates everything again (never trust the browser), so a field can
// still be rejected there, e.g. "email already registered".

/**
 * @param {unknown} error   what the api client threw
 * @param {Function} setError  React Hook Form's setError
 * @param {string[]} fields  names of the fields this form has
 * @returns {boolean} true if at least one error was shown on a field
 */
export function applyServerFieldErrors(error, setError, fields) {
  const details = Array.isArray(error?.details) ? error.details : [];
  let shown = false;
  for (const { field, message } of details) {
    if (fields.includes(field)) {
      setError(field, { type: 'server', message }, { shouldFocus: !shown });
      shown = true;
    }
  }
  return shown;
}
