// sitemap.xml and robots.txt for search engines (decision D-068). The sitemap lists only
// what a visitor can open: visible products, categories that have them, published
// articles and published information pages.
import { CONTENT_PAGES } from '@bhilore/shared/constants/content';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { VISIBLE_PRODUCT } from '../storefront/storefront.service.js';

const xmlEscape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

const day = (date) => new Date(date).toISOString().slice(0, 10);

export async function sitemapXml() {
  const [products, categories, posts, pages] = await Promise.all([
    prisma.product.findMany({
      where: VISIBLE_PRODUCT,
      select: { slug: true, updatedAt: true },
      orderBy: { name: 'asc' },
    }),
    prisma.category.findMany({
      where: { isActive: true, products: { some: VISIBLE_PRODUCT } },
      select: { slug: true },
      orderBy: { name: 'asc' },
    }),
    prisma.blogPost.findMany({
      where: { status: 'PUBLISHED' },
      select: { slug: true, updatedAt: true },
      orderBy: { publishedAt: 'desc' },
    }),
    prisma.contentPage.findMany({
      where: { isPublished: true },
      select: { key: true, contentUpdatedAt: true },
    }),
  ]);
  const slugOf = Object.fromEntries(CONTENT_PAGES.map((page) => [page.key, page.slug]));

  const entries = [
    { path: '/home' },
    { path: '/products' },
    { path: '/blog' },
    { path: '/contact' },
    ...categories.map((c) => ({ path: `/products?category=${encodeURIComponent(c.slug)}` })),
    ...products.map((p) => ({ path: `/products/${p.slug}`, lastmod: p.updatedAt })),
    ...posts.map((p) => ({ path: `/blog/${p.slug}`, lastmod: p.updatedAt })),
    ...pages.map((p) => ({ path: `/${slugOf[p.key]}`, lastmod: p.contentUpdatedAt })),
  ];
  const urls = entries
    .map(
      ({ path, lastmod }) =>
        `  <url><loc>${xmlEscape(`${env.siteUrl}${path}`)}</loc>${lastmod ? `<lastmod>${day(lastmod)}</lastmod>` : ''}</url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Allow listing of the shop (not accounts, cart, admin or the API), or block everything. */
export function robotsTxt() {
  if (env.SEARCH_ENGINES === 'block') {
    return 'User-agent: *\nDisallow: /\n';
  }
  return [
    'User-agent: *',
    'Disallow: /admin',
    'Disallow: /account',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /api/',
    '',
    `Sitemap: ${env.siteUrl}/sitemap.xml`,
    '',
  ].join('\n');
}
