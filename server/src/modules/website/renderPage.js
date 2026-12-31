// Puts a page's title, description and preview tags into the built index.html.
// Every value is HTML-escaped: product names and texts are typed by people.
import { env } from '../../config/env.js';

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

/** Absolute address: previews need full URLs. */
const absolute = (url) => (url.startsWith('/') ? `${env.siteUrl}${url}` : url);

/**
 * Cloudinary photos are made preview-friendly (WhatsApp skips large files): JPG,
 * automatic quality, at most 1200 px wide. Other addresses are used as they are.
 */
export function previewImage(url) {
  if (!url) return null;
  const match = url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/);
  return match ? `${match[1]}f_jpg,q_auto,w_1200,c_limit/${match[2]}` : absolute(url);
}

/** The <head> tags for one page. */
export function headTags(meta) {
  const url = `${env.siteUrl}${meta.canonicalPath}`;
  const image = previewImage(meta.image);
  const tags = [
    ['link', { rel: 'canonical', href: url }],
    !meta.index || env.SEARCH_ENGINES === 'block'
      ? ['meta', { name: 'robots', content: 'noindex' }]
      : null,
    ['meta', { property: 'og:site_name', content: meta.brand }],
    ['meta', { property: 'og:locale', content: 'en_IN' }],
    ['meta', { property: 'og:type', content: meta.type }],
    ['meta', { property: 'og:title', content: meta.title }],
    ['meta', { property: 'og:description', content: meta.description }],
    ['meta', { property: 'og:url', content: url }],
    image ? ['meta', { property: 'og:image', content: image }] : null,
    image ? ['meta', { property: 'og:image:alt', content: meta.imageAlt }] : null,
    meta.publishedAt
      ? [
          'meta',
          { property: 'article:published_time', content: new Date(meta.publishedAt).toISOString() },
        ]
      : null,
    ['meta', { name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' }],
    ['meta', { name: 'twitter:title', content: meta.title }],
    ['meta', { name: 'twitter:description', content: meta.description }],
    image ? ['meta', { name: 'twitter:image', content: image }] : null,
  ].filter(Boolean);
  return tags
    .map(([tag, attributes]) => {
      const text = Object.entries(attributes)
        .map(([name, value]) => `${name}="${escapeHtml(value)}"`)
        .join(' ');
      return `<${tag} ${text} />`;
    })
    .join('\n    ');
}

/**
 * index.html with this page's title, description and preview tags. The template is the
 * file Vite built (its <title> and description are replaced, the rest kept as is).
 */
export function renderPage(template, meta) {
  // Replacement FUNCTIONS, not strings: "$&" or "$1" in a product text must stay text.
  return template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(meta.title)}</title>`)
    .replace(
      /<meta\s+name="description"[^>]*>/,
      () => `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    )
    .replace('</head>', () => `    ${headTags(meta)}\n  </head>`);
}
