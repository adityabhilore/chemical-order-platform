// Formatted text ("rich text") written in the admin, e.g. category descriptions.
// One list for both sides: the admin editor offers exactly these choices, and the server
// keeps exactly these when it cleans the text (anything else is removed).

/** Fonts in the editor's Font menu. value '' = the website's normal font. */
export const RICH_TEXT_FONTS = [
  { label: 'Default', value: '' },
  { label: 'Playfair Display', value: "'Playfair Display Variable', Georgia, serif" },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
  { label: 'Courier New', value: "'Courier New', monospace" },
];

/** Sizes in the editor's Size menu. value '' = normal size. */
export const RICH_TEXT_SIZES = [
  { label: 'Small', value: '14px' },
  { label: 'Normal', value: '' },
  { label: 'Large', value: '18px' },
  { label: 'Larger', value: '22px' },
  { label: 'Huge', value: '28px' },
];

export const RICH_TEXT_ALIGNMENTS = ['left', 'center', 'right', 'justify'];

/** Longest formatted text accepted (the formatting codes count too). */
export const RICH_TEXT_MAX = 20000;

/**
 * Font colours. All are dark enough to read on white (WCAG AA, at least 4.5:1).
 * value '' = the website's normal text colour.
 */
export const RICH_TEXT_COLORS = [
  { label: 'Automatic', value: '' },
  { label: 'Dark grey', value: '#4b5563' },
  { label: 'Red', value: '#b91c1c' },
  { label: 'Orange', value: '#c2410c' },
  { label: 'Brown', value: '#92400e' },
  { label: 'Green', value: '#15803d' },
  { label: 'Teal', value: '#0f766e' },
  { label: 'Blue', value: '#1d4ed8' },
  { label: 'Purple', value: '#7e22ce' },
];

/** Highlight (background) colours: light, so dark text stays readable. '' = none. */
export const RICH_TEXT_HIGHLIGHTS = [
  { label: 'No highlight', value: '' },
  { label: 'Yellow', value: '#fef08a' },
  { label: 'Green', value: '#bbf7d0' },
  { label: 'Blue', value: '#bfdbfe' },
  { label: 'Pink', value: '#fbcfe8' },
  { label: 'Orange', value: '#fed7aa' },
  { label: 'Grey', value: '#e5e7eb' },
];

/** '#b91c1c' -> 'rgb(185, 28, 28)' (browsers write colours this way). */
export function hexToRgb(hex) {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Same colour written as #hex or rgb(...)? */
export function sameColor(a = '', b = '') {
  const normal = (value) =>
    value.startsWith('#')
      ? hexToRgb(value.toLowerCase())
      : value.replace(/\s+/g, '').replace(/,/g, ', ');
  return Boolean(a) && Boolean(b) && normal(a) === normal(b);
}
