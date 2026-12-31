// Validation rules for the Admin catalogue, used by BOTH the admin forms (instant
// inline errors) and the server (the real check: never trust the browser).
//
// Conventions (so create and edit behave predictably):
// - A field that is missing (undefined) means "not given": on create the database
//   default is used, on edit the value is left unchanged.
// - An optional text field that is empty ('' or spaces) means "clear it" (null).
// - Money is sent as a decimal STRING ("1250.50") so no rupee is ever lost to
//   floating-point rounding.
import { z } from 'zod';
import { ENUM_VALUES } from '../constants/catalogue.js';
import { RICH_TEXT_MAX } from '../constants/richText.js';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isBlank = (value) => typeof value === 'string' && value.trim() === '';
const blankToNull = (value) => (isBlank(value) ? null : value);
const blankToUndefined = (value) => (isBlank(value) ? undefined : value);
const toNumber = (value) => (typeof value === 'string' ? Number(value.trim()) : value);

/** Required text, e.g. requiredText('Enter the brand name', 100). */
export const requiredText = (message, max, min = 1) =>
  z
    .string({ error: message })
    .trim()
    // empty -> "Enter …" only (abort: the other length messages are skipped)
    .min(1, { error: message, abort: true })
    .min(min, `Use at least ${min} characters`)
    .max(max, `Use at most ${max} characters`);

/** Optional text: empty means "no value" (null). */
export const optionalText = (max) =>
  z.preprocess(
    blankToNull,
    z.string().trim().max(max, `Use at most ${max} characters`).nullable().optional(),
  );

/** Whole number with limits; empty means "not given". */
const wholeNumber = (label, min, max) =>
  z.preprocess(
    (value) => toNumber(blankToUndefined(value)),
    z
      .number({ error: `${label} must be a whole number` })
      .int(`${label} must be a whole number`)
      .min(min, `${label} must be at least ${min}`)
      .max(max, `${label} must be at most ${max}`)
      .optional(),
  );

/** Optional whole number; empty means "no value" (null). */
const optionalWholeNumber = (label, min, max) =>
  z.preprocess(
    (value) => toNumber(blankToNull(value)),
    z
      .number({ error: `${label} must be a whole number` })
      .int(`${label} must be a whole number`)
      .min(min, `${label} must be at least ${min}`)
      .max(max, `${label} must be at most ${max}`)
      .nullable()
      .optional(),
  );

/** Checkbox value. Also accepts "true"/"false" (sent by file-upload forms). */
export const booleanField = z.preprocess(
  (value) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  },
  z.boolean({ error: 'Choose yes or no' }).optional(),
);

/** Choice from a fixed list (database enum). */
const choice = (options, message) => z.enum(options, { error: message });

/** Link to another record (its id); empty means "none". */
const optionalReference = (message) =>
  z.preprocess(blankToNull, z.uuid({ error: message }).nullable().optional());

const requiredReference = (message) => z.uuid({ error: message });

/** INR amount as a string with up to 2 decimals, e.g. "1250.50". */
export const moneyField = z.preprocess(
  (value) => blankToNull(typeof value === 'number' ? String(value) : value),
  z
    .string({ error: 'Enter an amount in rupees, e.g. 1250.50' })
    .trim()
    .regex(/^\d{1,10}(?:\.\d{1,2})?$/, 'Enter an amount in rupees with up to 2 decimals')
    .nullable()
    .optional(),
);

export const slugField = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .toLowerCase()
    .max(120, 'Use at most 120 characters')
    .regex(SLUG_PATTERN, 'Use lower-case letters, numbers and hyphens, e.g. sodium-hydroxide')
    .nullable()
    .optional(),
);

export const emailField = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .toLowerCase()
    .max(254, 'Email address is too long')
    .pipe(z.email('Enter a valid email address'))
    .nullable()
    .optional(),
);

export const phoneField = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{6,20}$/, 'Enter a valid phone number, e.g. +91 98765 43210')
    .nullable()
    .optional(),
);

export const gstinField = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter a valid 15-character GSTIN')
    .nullable()
    .optional(),
);

const pincodeField = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9 -]{3,10}$/, 'Enter a valid PIN / postal code')
    .nullable()
    .optional(),
);

export const websiteField = z.preprocess(
  blankToNull,
  z
    .url({ protocol: /^https?$/, error: 'Enter a full web address, e.g. https://example.com' })
    .max(300, 'Web address is too long')
    .nullable()
    .optional(),
);

const countryField = z.preprocess(
  blankToUndefined,
  z.string().trim().max(60, 'Use at most 60 characters').optional(),
);

const dateField = z.preprocess(
  blankToNull,
  z.iso.date({ error: 'Enter a valid date' }).nullable().optional(),
);

/** CAS Registry Number with its check digit verified, e.g. 1310-73-2. */
export function isValidCasNumber(value) {
  const match = /^(\d{2,7})-(\d{2})-(\d)$/.exec(value);
  if (!match) return false;
  const digits = `${match[1]}${match[2]}`.split('').reverse();
  const sum = digits.reduce((total, digit, index) => total + Number(digit) * (index + 1), 0);
  return sum % 10 === Number(match[3]);
}

const casNumberField = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .refine(isValidCasNumber, 'Enter a valid CAS number, e.g. 1310-73-2 (check the digits)')
    .nullable()
    .optional(),
);

/** Other names, one per line in the form (names can contain commas, e.g. 1,2-dichloroethane). */
const synonymsField = z.preprocess(
  (value) => {
    const list = typeof value === 'string' ? value.split(/\r?\n/) : value;
    if (!Array.isArray(list)) return list;
    const seen = new Set();
    return list
      .map((item) => (typeof item === 'string' ? item.trim() : item))
      .filter((item) => {
        if (item === '') return false;
        const key = typeof item === 'string' ? item.toLowerCase() : item;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  },
  z
    .array(z.string().max(100, 'Each name can be at most 100 characters'))
    .max(20, 'Add at most 20 other names')
    .optional(),
);

const addressFields = {
  line1: optionalText(200),
  line2: optionalText(200),
  city: optionalText(100),
  state: optionalText(100),
  pincode: pincodeField,
  country: countryField,
};

// ---------------------------------------------------------------------
// Masters
// ---------------------------------------------------------------------

// The admin form sends name, description (formatted text, cleaned by the server),
// parent, publication status (isActive) and "show on home page". The web address (slug) is made from the name
// and kept when editing; slug and sortOrder are still accepted for imports and tools.
export const categorySchema = z.object({
  name: requiredText('Enter the category name', 100, 2),
  slug: slugField,
  description: optionalText(RICH_TEXT_MAX),
  parentId: optionalReference('Choose a valid parent category'),
  sortOrder: wholeNumber('Sort order', 0, 9999),
  isActive: booleanField,
  showOnHome: booleanField,
});

export const brandSchema = z.object({
  name: requiredText('Enter the brand name', 100, 2),
  slug: slugField,
  description: optionalText(1000),
  manufacturerId: optionalReference('Choose a valid manufacturer'),
  isActive: booleanField,
});

export const manufacturerSchema = z.object({
  name: requiredText('Enter the manufacturer name', 150, 2),
  slug: slugField,
  country: optionalText(60),
  website: websiteField,
  isActive: booleanField,
});

export const gradeSchema = z.object({
  name: requiredText('Enter the grade name', 60),
  slug: slugField,
  description: optionalText(500),
  sortOrder: wholeNumber('Sort order', 0, 9999),
  isActive: booleanField,
});

/** [PRIVATE] where we buy from */
export const supplierSchema = z.object({
  name: requiredText('Enter the supplier name', 150, 2),
  contactPerson: optionalText(100),
  email: emailField,
  phone: phoneField,
  gstin: gstinField,
  ...addressFields,
  notes: optionalText(5000),
  isActive: booleanField,
});

/** [PRIVATE] who fulfils and invoices */
export const sellerSchema = z.object({
  name: requiredText('Enter the seller name', 150, 2),
  legalName: optionalText(200),
  gstin: gstinField,
  email: emailField,
  phone: phoneField,
  ...addressFields,
  notes: optionalText(5000),
  isActive: booleanField,
});

// ---------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------

export const productSchema = z.object({
  name: requiredText('Enter the product name', 200, 2),
  slug: slugField,
  categoryId: requiredReference('Choose a category'),
  brandId: optionalReference('Choose a valid brand'),
  manufacturerId: optionalReference('Choose a valid manufacturer'),
  sellerId: optionalReference('Choose a valid seller'),
  sourceType: choice(ENUM_VALUES.sourceType, 'Choose where this product comes from'),
  isFeatured: booleanField,
  casNumber: casNumberField,
  chemicalFormula: optionalText(100),
  molecularWeight: optionalText(50),
  synonyms: synonymsField,
  shortDescription: optionalText(300),
  description: optionalText(10000),
  applications: optionalText(5000),
  metaTitle: optionalText(70),
  metaDescription: optionalText(170),
  internalNotes: optionalText(5000),
});

export const productUpdateSchema = productSchema.partial();

export const productStatusSchema = z.object({
  status: choice(ENUM_VALUES.productStatus, 'Choose a status'),
});

export const specificationsSchema = z.object({
  items: z
    .array(
      z.object({
        label: requiredText('Enter the property, e.g. Assay', 100),
        value: requiredText('Enter the value, e.g. 99.0', 200),
        unit: optionalText(30),
      }),
    )
    .max(50, 'Add at most 50 specification rows'),
});

// ---------------------------------------------------------------------
// Variants (grade + pack size) and private supplier offers
// ---------------------------------------------------------------------

const variantFields = {
  sku: z.preprocess(
    blankToNull,
    z
      .string()
      .trim()
      .toUpperCase()
      .max(40, 'Use at most 40 characters')
      .regex(/^[A-Z0-9][A-Z0-9._-]*$/, 'Use letters, numbers, dot, dash or underscore')
      .nullable()
      .optional(),
  ),
  gradeId: optionalReference('Choose a valid grade'),
  packSize: z.preprocess(
    (value) => (typeof value === 'number' ? String(value) : value),
    z
      .string({ error: 'Enter the pack size, e.g. 25' })
      .trim()
      .regex(/^\d{1,9}(?:\.\d{1,3})?$/, 'Enter the pack size as a number, up to 3 decimals')
      .refine((value) => Number(value) > 0, 'Pack size must be more than 0'),
  ),
  packUnit: choice(ENUM_VALUES.packUnit, 'Choose a unit'),
  packagingType: optionalText(60),
  priceStatus: choice(ENUM_VALUES.priceStatus, 'Choose how the price is shown'),
  price: moneyField,
  minOrderQty: wholeNumber('Minimum order', 1, 100000),
  orderQtyStep: wholeNumber('Quantity step', 1, 10000),
  availability: choice(ENUM_VALUES.availability, 'Choose availability'),
  isActive: booleanField,
  sortOrder: wholeNumber('Sort order', 0, 9999),
};

/**
 * Rules that need several fields together. Used by the form AND re-checked by the
 * server on the final values (after merging an edit with what is stored).
 * Returns [{ field, message }].
 */
export function variantRuleIssues({ priceStatus, price, minOrderQty = 1, orderQtyStep = 1 }) {
  const issues = [];
  if (
    priceStatus === 'CONFIRMED' &&
    !(price !== null && price !== undefined && Number(price) > 0)
  ) {
    issues.push({
      field: 'price',
      message: 'Enter the confirmed price (more than ₹0), or choose "Request a Quote"',
    });
  }
  if (Number(minOrderQty) % Number(orderQtyStep) !== 0) {
    issues.push({
      field: 'minOrderQty',
      message: 'Minimum order must be a multiple of the quantity step',
    });
  }
  return issues;
}

const addVariantIssues = (data, context) => {
  for (const issue of variantRuleIssues(data)) {
    context.addIssue({ code: 'custom', path: [issue.field], message: issue.message });
  }
};

export const variantSchema = z.object(variantFields).superRefine(addVariantIssues);
export const variantUpdateSchema = z.object(variantFields).partial();

const supplierOfferFields = {
  supplierId: requiredReference('Choose a supplier'),
  purchasePrice: moneyField,
  supplierProductCode: optionalText(60),
  leadTimeDays: optionalWholeNumber('Lead time', 0, 365),
  minPurchaseQty: optionalWholeNumber('Minimum purchase', 1, 1000000),
  notes: optionalText(2000),
  isPreferred: booleanField,
  validUntil: dateField,
};

export const supplierOfferSchema = z.object(supplierOfferFields);
export const supplierOfferUpdateSchema = supplierOfferSchema.omit({ supplierId: true }).partial();

// ---------------------------------------------------------------------
// Images and documents (the file itself is checked separately by the server)
// ---------------------------------------------------------------------

export const imageMetaSchema = z.object({
  altText: requiredText('Describe the image for people who cannot see it', 200, 3),
});

export const documentMetaSchema = z.object({
  type: choice(ENUM_VALUES.documentType, 'Choose the document type'),
  title: requiredText('Enter a title, e.g. Safety Data Sheet', 150, 2),
  isPublic: booleanField,
});

export const documentUpdateSchema = documentMetaSchema.partial();

export const reorderSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(50),
});
