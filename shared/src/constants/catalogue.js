// Catalogue choices shared by the admin forms and the server.
// `value` matches the database enums in server/prisma/schema.prisma.

const values = (options) => options.map((option) => option.value);

export const PRODUCT_SOURCE_TYPES = Object.freeze([
  { value: 'OUR_COMPANY', label: 'Our company' },
  { value: 'OTHER_COMPANY', label: 'Other company (partner)' },
]);

export const PRODUCT_STATUSES = Object.freeze([
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'ARCHIVED', label: 'Archived' },
]);

export const PRICE_STATUSES = Object.freeze([
  { value: 'ON_REQUEST', label: 'Request a Quote (no price shown)' },
  { value: 'CONFIRMED', label: 'Confirmed price' },
]);

export const AVAILABILITY_OPTIONS = Object.freeze([
  { value: 'IN_STOCK', label: 'In stock' },
  { value: 'ON_REQUEST', label: 'Available on request' },
  { value: 'OUT_OF_STOCK', label: 'Out of stock' },
]);

export const PACK_UNITS = Object.freeze([
  { value: 'G', label: 'g' },
  { value: 'KG', label: 'kg' },
  { value: 'TONNE', label: 'tonne' },
  { value: 'ML', label: 'mL' },
  { value: 'L', label: 'L' },
  { value: 'KL', label: 'kL' },
]);

export const DOCUMENT_TYPES = Object.freeze([
  { value: 'SDS', label: 'Safety Data Sheet (SDS)' },
  { value: 'TDS', label: 'Technical Data Sheet (TDS)' },
  { value: 'COA', label: 'Certificate of Analysis (COA)' },
  { value: 'OTHER', label: 'Other document' },
]);

export const ENUM_VALUES = Object.freeze({
  sourceType: values(PRODUCT_SOURCE_TYPES),
  productStatus: values(PRODUCT_STATUSES),
  priceStatus: values(PRICE_STATUSES),
  availability: values(AVAILABILITY_OPTIONS),
  packUnit: values(PACK_UNITS),
  documentType: values(DOCUMENT_TYPES),
});

/** File upload rules (decision D-038). The server checks the real file content too. */
export const UPLOAD_LIMITS = Object.freeze({
  imageMaxBytes: 5 * 1024 * 1024,
  documentMaxBytes: 10 * 1024 * 1024,
  imageMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  documentMimeTypes: ['application/pdf'],
  maxImagesPerProduct: 10,
  maxDocumentsPerProduct: 20,
});
