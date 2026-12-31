// Validation rules for the customer account, cart and order requests (Phase 6).
// Used by BOTH the browser (instant inline errors) and the server (the real check).
import { z } from 'zod';
import { ACCOUNT_LIMITS, INDIAN_STATES, ORDER_NUMBER_PATTERN } from '../constants/account.js';
import {
  companyNameSchema,
  emailSchema,
  indianMobileSchema,
  newPasswordSchema,
  optionalGstinSchema,
  personNameSchema,
} from './auth.js';

const blankToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value);

const optionalText = (max) =>
  z.preprocess(
    blankToNull,
    z.string().trim().max(max, `Use at most ${max} characters`).nullable().optional(),
  );

const requiredText = (message, max) =>
  z
    .string({ error: message })
    .trim()
    .min(1, { error: message, abort: true })
    .max(max, `Use at most ${max} characters`);

const uuid = (message) => z.string({ error: message }).trim().pipe(z.uuid(message));

// ---------------------------------------------------------------------
// Profile and addresses
// ---------------------------------------------------------------------

/** PATCH /account/profile. The email cannot be changed here (it is the login). */
export const profileSchema = z.object({
  name: personNameSchema,
  phone: indianMobileSchema,
  companyName: companyNameSchema,
  gstin: optionalGstinSchema,
});

/** A saved address (decision D-050). Orders keep their own copy. */
export const addressSchema = z.object({
  label: optionalText(40),
  contactName: requiredText('Enter the name of the person receiving the goods', 100),
  phone: indianMobileSchema,
  line1: requiredText('Enter the building, plot or street', 200),
  line2: optionalText(200),
  city: requiredText('Enter the city or town', 100),
  state: z.enum(INDIAN_STATES, { error: 'Choose a state' }),
  pincode: z
    .string({ error: 'Enter the 6-digit PIN code' })
    .trim()
    .min(1, { error: 'Enter the 6-digit PIN code', abort: true })
    .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code'),
  isDefault: z.boolean().optional(),
});

// ---------------------------------------------------------------------
// Cart and order requests
// ---------------------------------------------------------------------

const quantityField = z.coerce
  .number({ error: 'Enter the number of packs' })
  .int('Enter a whole number of packs')
  .min(1, 'Enter at least 1 pack')
  .max(ACCOUNT_LIMITS.maxQuantity, `At most ${ACCOUNT_LIMITS.maxQuantity} packs per line`);

/** POST /cart/items: add packs of a variant (added to what is already in the cart). */
export const cartAddSchema = z.object({
  variantId: uuid('Choose a pack size'),
  quantity: quantityField,
});

/** PATCH /cart/items/:variantId: set the number of packs. */
export const cartQuantitySchema = z.object({ quantity: quantityField });

/**
 * Minimum order and step rules of a variant. Returns a message, or null when fine.
 * quantityProblem(3, { minOrderQty: 2, orderQtyStep: 2 }) -> "Order in steps of 2 packs"
 */
export function quantityProblem(quantity, { minOrderQty = 1, orderQtyStep = 1 }) {
  if (!Number.isInteger(quantity) || quantity < 1) return 'Enter a whole number of packs';
  if (quantity < minOrderQty) return `Minimum order is ${minOrderQty} packs`;
  if (quantity % orderQtyStep !== 0) return `Order in steps of ${orderQtyStep} packs`;
  if (quantity > ACCOUNT_LIMITS.maxQuantity) {
    return `At most ${ACCOUNT_LIMITS.maxQuantity} packs per line`;
  }
  return null;
}

/** POST /orders: send the cart as an order request. Totals are never accepted (rule 6). */
export const placeOrderSchema = z.object({
  addressId: uuid('Choose a delivery address'),
  customerNote: optionalText(ACCOUNT_LIMITS.maxCustomerNote),
});

/** POST /orders/:orderNumber/cancel */
export const cancelOrderSchema = z.object({
  reason: optionalText(ACCOUNT_LIMITS.maxCancelReason),
});

export const orderNumberSchema = z.string().regex(ORDER_NUMBER_PATTERN);

// ---------------------------------------------------------------------
// Email links: verification and password reset (decisions D-053, D-054)
// ---------------------------------------------------------------------

const linkToken = z
  .string({ error: 'This link is incomplete' })
  .trim()
  .regex(/^[A-Za-z0-9_-]{20,200}$/, 'This link is incomplete or damaged');

export const verifyEmailSchema = z.object({ token: linkToken });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({ token: linkToken, password: newPasswordSchema });

/** Reset form in the browser: new password twice (the token comes from the link). */
export const resetPasswordFormSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string({ error: 'Confirm your password' }).min(1, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });
