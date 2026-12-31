// Shows text written in Admin (information pages, blog posts) with simple formatting.
// SAFE BY DESIGN: the text is turned into React elements here; HTML in the text is shown
// as plain text, never run. Supported marks (see FORMATTING_HELP):
//   ## Heading   ### Smaller heading   - list item   1. numbered item   > quote
//   **bold**   *italic*   [link text](https://example.com)   blank line = new paragraph
// The marks are read in richTextParse.js.
import { Fragment } from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/cn.js';
import { parseBlocks } from './richTextParse.js';

/** Only web, email, phone and same-site links; anything else stays plain text. */
function safeHref(href) {
  const value = href.trim();
  if (/^https?:\/\/[^\s]+$/i.test(value)) return { external: true, href: value };
  if (/^(mailto|tel):[^\s]+$/i.test(value)) return { external: true, href: value };
  if (/^\/(?!\/)[^\s]*$/.test(value)) return { external: false, href: value };
  return null;
}

const INLINE = /(\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|\[([^\]]+)\]\(([^)\s]+)\))/g;

function renderInline(text, keyPrefix) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${match.index}`;
    if (match[2]) {
      parts.push(
        <strong key={key} className="font-semibold text-neutral-900">
          {match[2]}
        </strong>,
      );
    } else if (match[3]) {
      parts.push(<em key={key}>{match[3]}</em>);
    } else {
      const link = safeHref(match[5]);
      if (!link) parts.push(match[4]);
      else if (link.external)
        parts.push(
          <a
            key={key}
            href={link.href}
            target={link.href.startsWith('http') ? '_blank' : undefined}
            rel="noopener noreferrer"
            className="font-medium text-primary-700 underline underline-offset-2 hover:text-primary-800"
          >
            {match[4]}
          </a>,
        );
      else
        parts.push(
          <Link
            key={key}
            to={link.href}
            className="font-medium text-primary-700 underline underline-offset-2 hover:text-primary-800"
          >
            {match[4]}
          </Link>,
        );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function RichText({ source, className, headingOffset = 0 }) {
  const blocks = parseBlocks(source);
  const H2 = headingOffset ? 'h3' : 'h2';
  const H3 = headingOffset ? 'h4' : 'h3';
  return (
    <div className={cn('text-base leading-relaxed text-neutral-700', className)}>
      {blocks.map((block, index) => {
        const key = `b${index}`;
        const inline = (text) => renderInline(text, key);
        switch (block.type) {
          case 'h2':
            return (
              <H2
                key={key}
                className="mt-10 mb-3 font-display text-2xl font-semibold text-neutral-950 first:mt-0"
              >
                {inline(block.text)}
              </H2>
            );
          case 'h3':
            return (
              <H3 key={key} className="mt-8 mb-2 text-lg font-semibold text-neutral-900 first:mt-0">
                {inline(block.text)}
              </H3>
            );
          case 'ul':
          case 'ol': {
            const List = block.type;
            return (
              <List
                key={key}
                className={cn(
                  'my-4 space-y-2 pl-6',
                  block.type === 'ul' ? 'list-disc' : 'list-decimal',
                  'marker:text-primary-600',
                )}
              >
                {block.items.map((item, itemIndex) => (
                  <li key={`${key}-${itemIndex}`}>
                    <Fragment>{renderInline(item, `${key}-${itemIndex}`)}</Fragment>
                  </li>
                ))}
              </List>
            );
          }
          case 'quote':
            return (
              <blockquote
                key={key}
                className="my-6 border-l-4 border-accent-400 bg-accent-50 px-5 py-4 text-neutral-800 italic"
              >
                {inline(block.text)}
              </blockquote>
            );
          default:
            return (
              <p key={key} className="my-4 first:mt-0 last:mb-0">
                {inline(block.text)}
              </p>
            );
        }
      })}
    </div>
  );
}
