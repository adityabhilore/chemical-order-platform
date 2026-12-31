// Links typed in the admin's Word-style editor (information pages).
// The server checks them again (server/src/lib/richText.js).

/** What a link may point to: a web address, an email, a phone number or a page of this site. */
export function normaliseLink(raw) {
  const text = raw.trim();
  if (!text) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(text)) return text;
  if (text.startsWith('/') && !text.startsWith('//')) return text;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return `mailto:${text}`;
  if (/^\+?[\d\s-]{7,}$/.test(text)) return `tel:${text.replace(/[\s-]/g, '')}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(text)) return `https://${text}`;
  return null; // not something we can link to
}
