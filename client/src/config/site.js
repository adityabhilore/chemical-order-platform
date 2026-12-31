// Site-wide settings that come from environment variables (no hardcoding in components).
// The brand name, contact details and WhatsApp number are edited by Admin in
// Admin > Site content (decision D-062) and read with useSite() from site/site-context.js.
// The values below are only used until those settings have loaded, or if they are empty.
export const FALLBACK_SITE_NAME = import.meta.env.VITE_SITE_NAME || 'Bhilore';

// WhatsApp click-to-chat (no API, just a link). Digits only with country code, e.g. 919876543210.
export const FALLBACK_WHATSAPP = (import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/\D/g, '');

/** wa.me link with a ready-made message, or null when no valid number is set. */
export function buildWhatsappLink(number, message) {
  const digits = String(number ?? '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
