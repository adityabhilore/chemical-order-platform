// Formatted text from the admin editor (category descriptions, information pages) is
// stored as HTML.
// HTML can carry scripts, so the server cleans it on every save AND every read: only the
// editor's own formatting survives (bold, italic, underline, lists, alignment, and the
// fonts and sizes in @bhilore/shared/constants/richText). Everything else is removed.
// The website then shows this cleaned HTML as it is.
// Information pages (Privacy Policy, …) may also have headings, quotes and links
// (cleanPageHtml); old pages written with text marks ("## Heading") are converted.
import {
  hexToRgb,
  RICH_TEXT_ALIGNMENTS,
  RICH_TEXT_COLORS,
  RICH_TEXT_FONTS,
  RICH_TEXT_HIGHLIGHTS,
  RICH_TEXT_SIZES,
} from '@bhilore/shared/constants/richText';
import { parseBlocks } from '@bhilore/shared/text/marks';
import sanitizeHtml from 'sanitize-html';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exactly = (values) => new RegExp(`^(${values.map(escapeRegex).join('|')})$`);

/** "'Times New Roman', Times, serif" also matches "\"Times New Roman\", Times, serif". */
const fontPattern = (value) =>
  value
    .split(',')
    .map((name) => `['"]?${escapeRegex(name.trim().replace(/^['"]|['"]$/g, ''))}['"]?`)
    .join('\\s*,\\s*');

const alignment = { 'text-align': [exactly(RICH_TEXT_ALIGNMENTS)] };
const fonts = new RegExp(
  `^(${RICH_TEXT_FONTS.filter((font) => font.value)
    .map((font) => fontPattern(font.value))
    .join('|')})$`,
);
const sizes = RICH_TEXT_SIZES.map((size) => size.value).filter(Boolean);

/** Only the palette colours, written as #hex (any case) or rgb(r, g, b). */
const palette = (list) => {
  const forms = list
    .map((color) => color.value)
    .filter(Boolean)
    .flatMap((hex) => [
      hex,
      hexToRgb(hex)
        .replace(/[()]/g, '\\$&')
        .replace(/, /g, ',\\s*')
        .replace('rgb\\(', 'rgb\\(\\s*'),
    ]);
  return new RegExp(`^(${forms.join('|')})$`, 'i');
};

const OPTIONS = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'span'],
  allowedAttributes: { p: ['style'], li: ['style'], span: ['style'] },
  allowedStyles: {
    p: alignment,
    li: alignment,
    span: {
      'font-family': [fonts],
      'font-size': [exactly(sizes)],
      color: [palette(RICH_TEXT_COLORS)],
      'background-color': [palette(RICH_TEXT_HIGHLIGHTS)],
    },
  },
  // Removed tags keep their text (e.g. <h1>Title</h1> -> Title), except these, whose
  // content is never text for readers
  nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'iframe', 'object'],
  disallowedTagsMode: 'discard',
};

/** Pages: everything above + headings, quotes and links (web, email, phone, this site). */
const PAGE_OPTIONS = {
  ...OPTIONS,
  allowedTags: [...OPTIONS.allowedTags, 'h2', 'h3', 'blockquote', 'a'],
  allowedAttributes: {
    ...OPTIONS.allowedAttributes,
    h2: ['style'],
    h3: ['style'],
    a: ['href', 'target', 'rel'],
  },
  allowedStyles: { ...OPTIONS.allowedStyles, h2: alignment, h3: alignment },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: false,
  transformTags: {
    // Outside links open in a new tab and never get access to this page
    a: (tagName, attribs) => {
      const href = (attribs.href ?? '').trim();
      const external = /^https?:/i.test(href);
      return {
        tagName,
        attribs: {
          href,
          ...(external && { target: '_blank', rel: 'noopener noreferrer nofollow' }),
        },
      };
    },
  },
};

// The editor's HTML always starts with a tag; old plain text (typed in a plain box) does not
const looksLikeHtml = (text) => /^<[a-z]/i.test(text);

const escapeText = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Plain text typed before the editor existed -> paragraphs. */
function plainToHtml(text) {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeText(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

const inlineMarks = (text) =>
  escapeText(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');

/** Text with marks ("## Heading", "- item", "**bold**", "[link](https://…)") -> HTML. */
export function marksToHtml(source) {
  return parseBlocks(source)
    .map((block) => {
      if (block.type === 'ul' || block.type === 'ol') {
        const items = block.items.map((item) => `<li><p>${inlineMarks(item)}</p></li>`).join('');
        return `<${block.type}>${items}</${block.type}>`;
      }
      if (block.type === 'quote')
        return `<blockquote><p>${inlineMarks(block.text)}</p></blockquote>`;
      return `<${block.type}>${inlineMarks(block.text)}</${block.type}>`;
    })
    .join('');
}

function clean(source, options) {
  const html = sanitizeHtml(source, options)
    .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/g, '') // empty paragraphs
    .trim();
  return richTextToPlain(html) ? html : null;
}

/**
 * Cleans formatted text for saving and showing. Returns null when nothing readable is
 * left (an empty editor sends "<p></p>").
 * @param {string | null | undefined} value  HTML from the editor, or old plain text
 */
export function cleanRichText(value) {
  if (value === null || value === undefined) return null;
  const source = String(value).trim();
  if (!source) return null;
  return clean(looksLikeHtml(source) ? source : plainToHtml(source), OPTIONS);
}

/**
 * Information page text (Privacy Policy, …) for saving and showing: headings, quotes and
 * links allowed. Old pages written with text marks are converted. '' when empty.
 */
export function cleanPageHtml(value) {
  const source = String(value ?? '').trim();
  if (!source) return '';
  return clean(looksLikeHtml(source) ? source : marksToHtml(source), PAGE_OPTIONS) ?? '';
}

/** The words only, e.g. for page descriptions in search results and link previews. */
export function richTextToPlain(html, max = Infinity) {
  if (!html) return '';
  const text = sanitizeHtml(String(html).replace(/<\/(p|li|h2|h3)>|<br\s*\/?>/gi, ' '), {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
