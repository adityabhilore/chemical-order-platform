// Validation rules for the Admin Panel's order requests and customers (Phase 7).
// Used by BOTH the browser (instant inline errors) and the server (the real check).
import { z } from 'zod';
import { ORDER_STATUSES } from '../constants/account.js';
import { moneyField } from './catalogue.js';

export const ADMIN_ORDER_LIMITS = Object.freeze({
  maxStatusNote: 500,
  maxCancelReason: 500,
  maxInternalNotes: 5000,
  maxPriceLines: 100,
});

const STATUS_VALUES = ORDER_STATUSES.map((status) => status.value);

const blankToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value);
const optionalText = (max) =>
  z.preprocess(
    blankToNull,
    z.string().trim().max(max, `Use at most ${max} characters`).nullable().optional(),
  );

/**
 * POST /admin/orders/:orderNumber/status. Any status may be chosen (decision D-057).
 * `expectedStatus` is the status the admin was looking at: if someone else changed it in
 * the meantime, the server refuses instead of silently overwriting their change.
 */
export const orderStatusChangeSchema = z
  .object({
    status: z.enum(STATUS_VALUES, { error: 'Choose the new status' }),
    expectedStatus: z.enum(STATUS_VALUES, { error: 'Reload the page and try again' }),
    note: optionalText(ADMIN_ORDER_LIMITS.maxStatusNote),
    cancelReason: optionalText(ADMIN_ORDER_LIMITS.maxCancelReason),
  })
  .refine((value) => value.status !== value.expectedStatus, {
    path: ['status'],
    message: 'Choose a different status',
  });

/** One line's price: an amount above ₹0, or empty for "Request a Quote". */
const linePrice = moneyField.refine((value) => value == null || Number(value) > 0, {
  message: 'Enter more than ₹0, or leave empty for "Request a Quote"',
});

/** PATCH /admin/orders/:orderNumber/prices (decision D-058). */
export const orderPricesSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.uuid('This line was not found'),
        unitPrice: linePrice,
      }),
    )
    .min(1, 'Nothing to save')
    .max(ADMIN_ORDER_LIMITS.maxPriceLines),
});

/** PATCH /admin/orders/:orderNumber/notes: private notes for the team. */
export const orderInternalNotesSchema = z.object({
  internalNotes: optionalText(ADMIN_ORDER_LIMITS.maxInternalNotes),
});

/** PATCH /admin/customers/:id/status: block or unblock a customer account. */
export const customerAccessSchema = z.object({
  isActive: z.boolean({ error: 'Choose active or blocked' }),
});
