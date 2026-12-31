import { AppError } from '../utils/AppError.js';

// Validates req.body against a Zod schema and replaces it with the cleaned data
// (trimmed, lower-cased email, normalised phone…). Invalid input → 400 with per-field
// messages (formatted by errorHandler). Unknown fields are dropped.
export function validateBody(schema) {
  return (req, _res, next) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** router.param('id', checkUuidParam): an id that cannot exist answers 404 straight away. */
export function checkUuidParam(_req, _res, next, value) {
  if (!UUID_PATTERN.test(value)) {
    return next(new AppError(404, 'This record was not found.', { code: 'NOT_FOUND' }));
  }
  return next();
}
