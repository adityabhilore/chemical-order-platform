// Reading the simple formatting marks used in Admin texts (blog posts; information pages
// written before the Word-style editor). Shared: the website shows them (RichText.jsx) and
// the server converts old information pages to formatted HTML (server/src/lib/richText.js).
export const FORMATTING_HELP = [
  ['## Heading', 'section heading'],
  ['### Heading', 'smaller heading'],
  ['- item', 'bullet list'],
  ['1. item', 'numbered list'],
  ['**bold**', 'bold text'],
  ['*italic*', 'italic text'],
  ['[text](https://…)', 'link'],
  ['> text', 'highlighted quote'],
];

/** Splits the text into blocks: headings, paragraphs, lists and quotes. */
export function parseBlocks(source) {
  const lines = String(source ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n');
  const blocks = [];
  let paragraph = [];
  let list = null;
  let quote = null;

  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'p', text: paragraph.join(' ') });
    if (list) blocks.push(list);
    if (quote) blocks.push({ type: 'quote', text: quote.join(' ') });
    paragraph = [];
    list = null;
    quote = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);
    const quoted = /^>\s?(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ type: heading[1].length === 2 ? 'h2' : 'h3', text: heading[2] });
    } else if (bullet || numbered) {
      const type = bullet ? 'ul' : 'ol';
      if (paragraph.length || quote || (list && list.type !== type)) flush();
      list ??= { type, items: [] };
      list.items.push((bullet ?? numbered)[1]);
    } else if (quoted) {
      if (paragraph.length || list) flush();
      quote ??= [];
      quote.push(quoted[1]);
    } else {
      if (list || quote) flush();
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

/** First paragraph as plain text (used for previews when there is no summary). */
export function plainSummary(source, max = 160) {
  const first = parseBlocks(source).find((block) => block.type === 'p');
  if (!first) return '';
  const text = first.text.replace(/\*\*|\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}
