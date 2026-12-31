// Validation rules for Phase 8: site settings, information pages, blog posts and enquiries.
// Used by BOTH the browser (instant inline errors) and the server (the real check).
import { z } from 'zod';
import { INDIAN_STATES } from '../constants/account.js';
import { CONTENT_LIMITS, ENQUIRY_STATUSES, HIGHLIGHT_ICONS } from '../constants/content.js';
import { emailSchema, indianMobileSchema, personNameSchema } from './auth.js';
import {
  booleanField,
  emailField,
  gstinField,
  optionalText,
  phoneField,
  requiredText,
  slugField,
  websiteField,
} from './catalogue.js';

const blankToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value);

/** WhatsApp number: digits with the country code. "+91 98765 43210" becomes "919876543210". */
const whatsappField = z.preprocess(
  (value) => (typeof value === 'string' ? blankToNull(value.replace(/[\s()+-]/g, '')) : value),
  z
    .string()
    .regex(/^\d{11,15}$/, 'Digits with the country code, e.g. 919876543210')
    .nullable()
    .optional(),
);

const stateField = z.preprocess(
  blankToNull,
  z.enum(INDIAN_STATES, { error: 'Choose a state' }).nullable().optional(),
);

const pincodeField = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code')
    .nullable()
    .optional(),
);

/** One "Why choose us" card. */
export const highlightSchema = z.object({
  icon: z.enum(
    HIGHLIGHT_ICONS.map((icon) => icon.value),
    { error: 'Choose an icon' },
  ),
  title: requiredText('Enter a short title', 60),
  text: requiredText('Enter one or two sentences', 200),
});

/** PATCH /admin/site (decision D-062). Every field except the brand name is optional. */
export const siteSettingsSchema = z.object({
  brandName: requiredText('Enter the brand name', 60),
  tagline: optionalText(120),
  phone: phoneField,
  whatsappNumber: whatsappField,
  email: emailField,
  addressLine: optionalText(200),
  city: optionalText(80),
  state: stateField,
  pincode: pincodeField,
  mapUrl: websiteField,
  openingHours: optionalText(500),
  gstin: gstinField,
  instagramUrl: websiteField,
  facebookUrl: websiteField,
  linkedinUrl: websiteField,
  youtubeUrl: websiteField,
  xUrl: websiteField,
  announcement: optionalText(160),
  heroTitle: optionalText(100),
  heroSubtitle: optionalText(300),
  heroImageAlt: optionalText(150),
  highlights: z
    .array(highlightSchema)
    .max(CONTENT_LIMITS.maxHighlights, `Add at most ${CONTENT_LIMITS.maxHighlights} cards`)
    .optional(),
});

/** PATCH /admin/pages/:key (decision D-063). */
export const contentPageSchema = z.object({
  title: requiredText('Enter the page title', 100),
  content: z
    .string()
    .max(CONTENT_LIMITS.maxPageLength, 'This page is too long')
    .optional()
    .default(''),
  isPublished: booleanField,
});

/** Tags: typed as "fragrance, ethanol" or sent as a list. Lower-case, no duplicates. */
const tagsField = z.preprocess(
  (value) => {
    const list = typeof value === 'string' ? value.split(',') : value;
    if (!Array.isArray(list)) return list;
    return [
      ...new Set(
        list
          .map((tag) => (typeof tag === 'string' ? tag.trim().toLowerCase() : tag))
          .filter((tag) => tag !== ''),
      ),
    ];
  },
  z
    .array(z.string().max(30, 'Each tag can be at most 30 characters'))
    .max(CONTENT_LIMITS.maxTags, `Add at most ${CONTENT_LIMITS.maxTags} tags`)
    .optional(),
);

/** POST / PATCH /admin/blog (decision D-064). Publishing is a separate action. */
export const blogPostSchema = z.object({
  title: requiredText('Enter the title', 150, 3),
  slug: slugField,
  excerpt: optionalText(300),
  content: z
    .string()
    .max(CONTENT_LIMITS.maxPostLength, 'This post is too long')
    .optional()
    .default(''),
  tags: tagsField,
  coverImageAlt: optionalText(150),
});

export const blogStatusSchema = z.object({
  status: z.enum(['DRAFT', 'PUBLISHED'], { error: 'Choose Draft or Published' }),
});

const optionalMobile = z.preprocess(blankToNull, indianMobileSchema.nullable().optional());

/**
 * POST /enquiries (decision D-065): Contact page and "Ask about this product".
 * `website` is a hidden trap field: people never see it, simple spam robots fill it in.
 */
export const enquirySchema = z.object({
  name: personNameSchema,
  companyName: optionalText(120),
  email: emailSchema,
  phone: optionalMobile,
  message: requiredText('Write your message', CONTENT_LIMITS.maxEnquiryMessage, 10),
  productId: z.preprocess(blankToNull, z.uuid('Unknown product').nullable().optional()),
  website: z.string().max(200).optional(),
});

/** PATCH /admin/enquiries/:id */
export const enquiryUpdateSchema = z.object({
  status: z
    .enum(
      ENQUIRY_STATUSES.map((status) => status.value),
      { error: 'Choose a status' },
    )
    .optional(),
  internalNotes: optionalText(5000),
});
