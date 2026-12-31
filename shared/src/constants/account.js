// Fixed lists for customer accounts, carts and order requests (Phase 6).

/** States and union territories of India, for address forms. */
export const INDIAN_STATES = Object.freeze([
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]);

/** Order statuses (business rule 7) with the words customers see. */
export const ORDER_STATUSES = Object.freeze([
  { value: 'PENDING', label: 'Pending', description: 'Received. Our team will contact you.' },
  { value: 'CONFIRMED', label: 'Confirmed', description: 'Price and availability confirmed.' },
  { value: 'PROCESSING', label: 'Processing', description: 'Being prepared for dispatch.' },
  { value: 'SHIPPED', label: 'Shipped', description: 'On its way to you.' },
  { value: 'DELIVERED', label: 'Delivered', description: 'Delivered to your address.' },
  { value: 'CANCELLED', label: 'Cancelled', description: 'This request was cancelled.' },
]);

/** Limits that keep carts, address books and orders a sensible size. */
export const ACCOUNT_LIMITS = Object.freeze({
  maxAddresses: 20,
  maxCartLines: 50,
  maxQuantity: 100000, // packs per line
  maxCustomerNote: 1000,
  maxCancelReason: 500,
});

/** Format of order request numbers, e.g. ORQ-2026-000123 (decision D-017). */
export const ORDER_NUMBER_PATTERN = /^ORQ-\d{4}-\d{6}$/;
