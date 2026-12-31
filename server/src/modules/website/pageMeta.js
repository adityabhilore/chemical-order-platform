// What a page is about, for link previews (WhatsApp, Facebook, LinkedIn) and search
// engines: title, description, image, the HTTP status, and whether it may be listed.
// Decision D-068. Data comes from the SAME public services as the API, so only what a
// visitor may see can ever reach a preview (business rule 3).
import { cleanRichText, richTextToPlain } from '../../lib/richText.js';
import { CONTENT_PAGES, DEFAULT_HERO, DEFAULT_HOME_TITLE } from '@bhilore/shared/constants/content';
import { prisma } from '../../lib/prisma.js';
import { getPublished } from '../blog/blog.service.js';
import { getPublicPage, getPublicSite } from '../site/site.service.js';
import { getProduct } from '../storefront/storefront.service.js';

/** Pages that must never be listed by search engines (accounts, cart, admin, forms). */
const PRIVATE_PREFIXES = [
  '/admin',
  '/account',
  '/cart',
  '/checkout',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/dev',
];
const INFO_SLUGS = new Set(CONTENT_PAGES.map((page) => page.slug));
const DESCRIPTION_MAX = 200;

const isPrivate = (path) =>
  PRIVATE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

/** "## Heading\nSome **bold** [link](/x) text" → "Some bold link text" (first paragraph). */
export function plainText(source, max = DESCRIPTION_MAX) {
  if (!source) return '';
  const paragraph =
    source
      .replace(/^\s*#{1,6}\s.*$/gm, '') // headings are not description text
      .split(/\n\s*\n/)
      .map((block) => block.trim())
      .find((block) => block && !/^([-*>]|\d+\.)\s/.test(block)) ?? '';
  const text = paragraph
    .replace(/\*\*|\*|`/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Notifies "not found" from the public services without treating it as a crash. */
const orNull = (promise) =>
  promise.catch((error) => {
    if (error?.statusCode === 404) return null;
    throw error;
  });

/**
 * @param {string} path  e.g. "/products/acetone"
 * @param {URLSearchParams} query
 * @returns {Promise<{status, title, description, image, imageAlt, type, index, canonicalPath, publishedAt?}>}
 */
export async function pageMeta(path, query) {
  const { settings, pages } = await getPublicSite();
  const brand = settings.brandName;
  const base = {
    status: 200,
    brand,
    title: `${settings.tagline || DEFAULT_HOME_TITLE} · ${brand}`,
    description: settings.heroSubtitle || DEFAULT_HERO.subtitle,
    image: settings.heroImageUrl || settings.logoUrl || null,
    imageAlt: settings.heroImageAlt || brand,
    type: 'website',
    index: true,
    canonicalPath: path,
  };
  const titled = (title) => `${title} · ${brand}`;
  const notFound = (title) => ({ ...base, status: 404, title: titled(title), index: false });

  if (path === '/home') return base; // the home page ("/" redirects here, D-073)

  if (isPrivate(path)) return { ...base, title: brand, index: false };

  if (path === '/products') {
    const slug = query.get('category');
    const category = slug
      ? await prisma.category.findFirst({
          where: { slug, isActive: true },
          select: { name: true, description: true },
        })
      : null;
    if (category) {
      return {
        ...base,
        title: titled(category.name),
        description:
          richTextToPlain(cleanRichText(category.description), DESCRIPTION_MAX) ||
          `${category.name} from ${brand}. ${base.description}`,
        canonicalPath: `/products?category=${encodeURIComponent(slug)}`,
      };
    }
    return { ...base, title: titled('Products') };
  }

  const product = path.match(/^\/products\/([^/]+)$/);
  if (product) {
    const found = await orNull(getProduct(decodeURIComponent(product[1])));
    if (!found) return notFound('Product not available');
    const item = found.product;
    const image = item.images[0];
    return {
      ...base,
      title: titled(item.metaTitle || item.name),
      description:
        item.metaDescription ||
        item.shortDescription ||
        plainText(item.description) ||
        `${item.name}${item.casNumber ? ` (CAS ${item.casNumber})` : ''} from ${brand}. Choose the grade and pack size and send an order request.`,
      image: image?.url ?? base.image,
      imageAlt: image ? image.altText || item.name : base.imageAlt,
      type: 'product',
    };
  }

  if (path === '/blog') return { ...base, title: titled('Blog') };

  const article = path.match(/^\/blog\/([^/]+)$/);
  if (article) {
    const found = await orNull(getPublished(decodeURIComponent(article[1])));
    if (!found) return notFound('Article not available');
    const post = found.post;
    return {
      ...base,
      title: titled(post.title),
      description: post.excerpt || plainText(post.content) || base.description,
      image: post.coverImageUrl || base.image,
      imageAlt: post.coverImageUrl ? post.coverImageAlt || post.title : base.imageAlt,
      type: 'article',
      publishedAt: post.publishedAt,
    };
  }

  if (path === '/contact') {
    return {
      ...base,
      title: titled('Contact us'),
      description: `Call, WhatsApp or write to ${brand}. Ask about any product, grade or pack size.`,
    };
  }

  const slug = path.slice(1);
  if (INFO_SLUGS.has(slug)) {
    const published = pages.some((page) => page.slug === slug);
    const found = published ? await orNull(getPublicPage(slug)) : null;
    if (!found) return notFound('Page not available');
    return {
      ...base,
      title: titled(found.page.title),
      // The page text is formatted HTML; the description skips its headings
      description:
        richTextToPlain(
          found.page.content.replace(/<h([23])[^>]*>[\s\S]*?<\/h\1>/g, ''),
          DESCRIPTION_MAX,
        ) || base.description,
    };
  }

  return notFound('Page not found');
}
