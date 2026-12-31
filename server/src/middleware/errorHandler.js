import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

/**
 * Field names behind a unique-constraint error. With the PostgreSQL adapter Prisma only
 * reports the index name, e.g. "Grade_name_key" or "SupplierOffer_variantId_supplierId_key".
 */
function uniqueFields(meta) {
  if (Array.isArray(meta?.target)) return meta.target;
  const cause = meta?.driverAdapterError?.cause;
  if (Array.isArray(cause?.constraint?.fields)) return cause.constraint.fields;
  const index = cause?.constraint?.index;
  const table = cause?.table ?? meta?.modelName;
  if (typeof index === 'string' && table && index.startsWith(`${table}_`)) {
    return index
      .slice(table.length + 1)
      .replace(/_key$/, '')
      .split('_');
  }
  return [];
}

const isCheckViolation = (err) =>
  err.meta?.driverAdapterError?.cause?.originalCode === '23514' ||
  err.meta?.driverAdapterError?.cause?.code === '23514';

/**
 * Turns database rule violations into clear client errors. Services check the common
 * cases first with friendlier messages; this is the safety net (e.g. two admins saving
 * the same name at the same moment).
 */
function fromDatabaseError(err, req) {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) return null;

  if (err.code === 'P2002') {
    const fields = uniqueFields(err.meta).map((field) => field.replaceAll('"', ''));
    return new AppError(409, 'This value is already used by another record.', {
      code: 'DUPLICATE',
      details: fields.map((field) => ({ field, message: 'Already used by another record' })),
    });
  }
  if (err.code === 'P2003') {
    return req.method === 'DELETE'
      ? new AppError(409, 'This record is still linked to other records. Deactivate it instead.', {
          code: 'IN_USE',
        })
      : new AppError(400, 'A selected option no longer exists. Reload the page and try again.', {
          code: 'INVALID_REFERENCE',
        });
  }
  if (isCheckViolation(err)) {
    return new AppError(400, 'Some values are not allowed. Check the form and try again.', {
      code: 'CHECK_VIOLATION',
    });
  }
  if (err.code === 'P2025') {
    return new AppError(404, 'This record was not found. It may have been deleted.', {
      code: 'NOT_FOUND',
    });
  }
  return null;
}

// Central error handler. Every error in the app ends up here and is turned into
// ONE consistent JSON shape:  { success: false, error: { code, message, details? } }
// Express 5 forwards errors from async route handlers here automatically.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  // Validation errors from Zod schemas -> 400 with per-field messages
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Some fields are invalid.',
        details: err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
  }

  // Malformed JSON body sent by the client
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON.' },
    });
  }

  // Body too large (over the 1 MB limit in app.js)
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request is too large.' },
    });
  }

  // Other problems Express's body reader marks as the sender's fault (e.g. an unknown
  // text encoding): answer with their 4xx status instead of a 500.
  if (err?.expose && err.status >= 400 && err.status < 500 && typeof err.type === 'string') {
    return res.status(err.status).json({
      success: false,
      error: { code: 'BAD_REQUEST', message: 'The request could not be read.' },
    });
  }

  // Database rule violations (unique, foreign key, not found)
  const databaseError = fromDatabaseError(err, req);
  if (databaseError) err = databaseError;

  // Errors we raised on purpose
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined && { details: err.details }),
      },
    });
  }

  // Anything else is an unexpected bug: log it fully, but never leak internals in production
  console.error(
    `[${new Date().toISOString()}] Unhandled error on ${req.method} ${req.originalUrl}`,
  );
  console.error(err);

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: env.isProduction
        ? 'Something went wrong. Please try again.'
        : String(err?.message ?? err),
    },
  });
}
