// Fixed lists for Phase 8: site content, information pages, blog and enquiries.

/**
 * Information pages (keys match the ContentPageKey enum) and their web addresses.
 * `inMainMenu`: always listed in the website's main menu (the page says "not published
 * yet" until Admin publishes it). About us joins the menu only once published.
 */
export const CONTENT_PAGES = Object.freeze([
  { key: 'ABOUT', slug: 'about', title: 'About us' },
  { key: 'PRIVACY', slug: 'privacy-policy', title: 'Privacy Policy', inMainMenu: true },
  { key: 'RETURNS', slug: 'returns-policy', title: 'Return & Refund Policy', inMainMenu: true },
  { key: 'TERMS', slug: 'terms', title: 'Terms and conditions' },
  { key: 'SHIPPING', slug: 'shipping-policy', title: 'Shipping and delivery' },
]);

/**
 * Home page words used until the team writes its own in Admin > Site content. Shared, so
 * the website and the server's link previews (decision D-068) say exactly the same thing.
 */
export const DEFAULT_HERO = Object.freeze({
  eyebrow: 'For business buyers',
  title: 'Fragrance and aroma chemicals for your business',
  subtitle:
    'Choose products, grades and pack sizes, then send one order request. Our team confirms price, availability and delivery with you directly.',
});

/** Home page browser-tab title until a tagline is saved. */
export const DEFAULT_HOME_TITLE = 'Fragrance and aroma chemicals';

/** Icons the admin can pick for a "Why choose us" card (names of lucide icons on the client). */
export const HIGHLIGHT_ICONS = Object.freeze([
  { value: 'quality', label: 'Quality (shield)' },
  { value: 'lab', label: 'Laboratory (flask)' },
  { value: 'certified', label: 'Certified (badge)' },
  { value: 'delivery', label: 'Delivery (truck)' },
  { value: 'packaging', label: 'Packaging (box)' },
  { value: 'support', label: 'Support (headset)' },
  { value: 'bulk', label: 'Bulk supply (boxes)' },
  { value: 'custom', label: 'Custom blends (sparkles)' },
  { value: 'natural', label: 'Natural (leaf)' },
  { value: 'price', label: 'Fair prices (rupee)' },
]);

export const ENQUIRY_STATUSES = Object.freeze([
  { value: 'NEW', label: 'New' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'CLOSED', label: 'Closed' },
]);

export const BLOG_POST_STATUSES = Object.freeze([
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PUBLISHED', label: 'Published' },
]);

export const CONTENT_LIMITS = Object.freeze({
  maxHighlights: 6,
  maxPageLength: 50000,
  maxPostLength: 100000,
  maxTags: 8,
  maxEnquiryMessage: 2000,
});
