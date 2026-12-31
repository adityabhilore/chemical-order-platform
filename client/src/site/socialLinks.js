// Social profile links from the site settings, in display order. Empty ones are skipped.
const SOCIAL_FIELDS = [
  ['instagramUrl', 'Instagram'],
  ['facebookUrl', 'Facebook'],
  ['linkedinUrl', 'LinkedIn'],
  ['youtubeUrl', 'YouTube'],
  ['xUrl', 'X (Twitter)'],
];

export function socialLinks(settings) {
  if (!settings) return [];
  return SOCIAL_FIELDS.filter(([field]) => settings[field]).map(([field, label]) => ({
    label,
    href: settings[field],
  }));
}

/** "Shop 4, Market Yard, Pune, Maharashtra 411037" (only the parts that are filled in). */
export function addressText(settings) {
  if (!settings) return '';
  const cityLine = [settings.city, [settings.state, settings.pincode].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ');
  return [settings.addressLine, cityLine].filter(Boolean).join(', ');
}

/** tel: link from a typed phone number: "98765 43210" → "tel:+919876543210". */
export function telHref(phone) {
  const raw = String(phone ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return `tel:+${digits}`;
  if (digits.length === 10) return `tel:+91${digits}`;
  return `tel:${digits}`;
}
