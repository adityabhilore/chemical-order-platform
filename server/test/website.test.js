// Phase 9.4 (decision D-068): the server serves the built website with per-page titles,
// descriptions and link-preview tags, plus sitemap.xml and robots.txt.
// A small fake "built website" is written to a temp folder, like Vite's output.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { previewImage } from '../src/modules/website/renderPage.js';
import { resetDatabase, seedCatalogue } from './helpers.js';

const dist = mkdtempSync(path.join(tmpdir(), 'bhilore-dist-'));
mkdirSync(path.join(dist, 'assets'));
writeFileSync(
  path.join(dist, 'index.html'),
  `<!doctype html>
<html lang="en-IN">
  <head>
    <meta charset="UTF-8" />
    <title>Bhilore</title>
    <meta name="description" content="B2B chemical marketplace" />
    <script type="module" crossorigin src="/assets/index-abc123.js"></script>
  </head>
  <body><div id="root"></div></body>
</html>`,
);
writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log("app")');
writeFileSync(path.join(dist, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');

const app = createApp({ websiteDir: dist });
const apiOnly = createApp({ websiteDir: null });
const get = (url) => request(app).get(url);

/** Value of <meta property|name="key" content="…"> in the page. */
const metaOf = (html, key) =>
  html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];
const titleOf = (html) => html.match(/<title>([^<]*)<\/title>/)?.[1];

let world;
beforeEach(async () => {
  await resetDatabase();
  const catalogue = await seedCatalogue();
  await prisma.siteSettings.upsert({
    where: { id: 1 },
    create: { id: 1, brandName: 'Aroma House', tagline: 'Perfumery ingredients' },
    update: { brandName: 'Aroma House', tagline: 'Perfumery ingredients' },
  });
  await prisma.product.update({
    where: { id: catalogue.acetone.id },
    data: {
      shortDescription: 'Fast-drying solvent <script>alert(1)</script> for $& labs',
      images: {
        create: {
          url: 'https://res.cloudinary.com/demo/image/upload/v1/bhilore/acetone.png',
          publicId: 'bhilore/acetone',
          altText: 'Acetone bottle',
        },
      },
    },
  });
  world = catalogue;
});
after(async () => {
  rmSync(dist, { recursive: true, force: true });
  await prisma.$disconnect();
});

describe('pages carry their own title, description and preview', () => {
  test('product page: name, safe description, photo, type, canonical address', async () => {
    const res = await get('/products/acetone');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/html/);
    assert.equal(res.headers['cache-control'], 'no-cache');
    const html = res.text;
    assert.equal(titleOf(html), 'Acetone · Aroma House');
    assert.equal(metaOf(html, 'og:title'), 'Acetone · Aroma House');
    assert.equal(metaOf(html, 'og:type'), 'product');
    assert.equal(metaOf(html, 'og:site_name'), 'Aroma House');
    // typed text stays text: no live <script>, "$&" kept as written
    assert.equal(html.includes('<script>alert(1)'), false);
    assert.equal(
      metaOf(html, 'og:description'),
      'Fast-drying solvent &lt;script&gt;alert(1)&lt;/script&gt; for $&amp; labs',
    );
    assert.equal(
      metaOf(html, 'og:image'),
      'https://res.cloudinary.com/demo/image/upload/f_jpg,q_auto,w_1200,c_limit/v1/bhilore/acetone.png',
    );
    assert.equal(metaOf(html, 'og:image:alt'), 'Acetone bottle');
    assert.equal(metaOf(html, 'twitter:card'), 'summary_large_image');
    assert.match(
      html,
      /<link rel="canonical" href="http:\/\/localhost:5173\/products\/acetone" \/>/,
    );
    assert.equal(metaOf(html, 'robots'), undefined, 'a public product may be listed');
    // the rest of the built page is untouched
    assert.ok(html.includes('<script type="module" crossorigin src="/assets/index-abc123.js">'));
  });

  test('the admin SEO fields win when filled in', async () => {
    await prisma.product.update({
      where: { id: world.acetone.id },
      data: {
        metaTitle: 'Acetone AR 99.5%',
        metaDescription: 'Lab grade acetone in 2.5 L bottles.',
      },
    });
    const html = (await get('/products/acetone')).text;
    assert.equal(titleOf(html), 'Acetone AR 99.5% · Aroma House');
    assert.equal(metaOf(html, 'description'), 'Lab grade acetone in 2.5 L bottles.');
  });

  test('nothing private reaches a page (product notes, seller, source)', async () => {
    const html = (await get('/products/acetone')).text;
    for (const secret of ['SECRET-NOTE', 'Secret Seller', 'OTHER_COMPANY', 'sourceType']) {
      assert.equal(html.includes(secret), false, secret);
    }
  });

  test('home, list, category, blog and contact pages', async () => {
    // Opening the website shows the home page at /home (D-073)
    const root = await get('/?category=solvents');
    assert.equal(root.status, 302);
    assert.equal(root.headers.location, '/home?category=solvents');
    assert.equal((await get('/')).headers.location, '/home');
    const home = (await get('/home')).text;
    assert.equal(titleOf(home), 'Perfumery ingredients · Aroma House');
    assert.equal(metaOf(home, 'og:type'), 'website');
    assert.equal(titleOf((await get('/products')).text), 'Products · Aroma House');
    const category = (await get('/products?category=solvents')).text;
    assert.equal(titleOf(category), 'Solvents · Aroma House');
    assert.match(
      category,
      /rel="canonical" href="http:\/\/localhost:5173\/products\?category=solvents"/,
    );
    assert.equal(titleOf((await get('/blog')).text), 'Blog · Aroma House');
    assert.equal(titleOf((await get('/contact')).text), 'Contact us · Aroma House');
  });

  test('a published article uses its title, summary and date', async () => {
    await prisma.blogPost.create({
      data: {
        title: 'Storing aroma chemicals',
        slug: 'storing-aroma-chemicals',
        excerpt: 'Keep them cool and dark.',
        content: '## Storage\nKeep containers closed.',
        status: 'PUBLISHED',
        publishedAt: new Date('2026-12-01T10:00:00Z'),
      },
    });
    const html = (await get('/blog/storing-aroma-chemicals')).text;
    assert.equal(titleOf(html), 'Storing aroma chemicals · Aroma House');
    assert.equal(metaOf(html, 'og:type'), 'article');
    assert.equal(metaOf(html, 'og:description'), 'Keep them cool and dark.');
    assert.equal(metaOf(html, 'article:published_time'), '2026-12-01T10:00:00.000Z');
  });

  test('an information page uses the first paragraph as its description', async () => {
    await prisma.contentPage
      .update({
        where: { key: 'PRIVACY' },
        data: {
          content: '## Who we are\nWe collect your **name** and [email](/contact) only.',
          isPublished: true,
        },
      })
      .catch(async () => {
        await prisma.contentPage.create({
          data: {
            key: 'PRIVACY',
            title: 'Privacy Policy',
            content: '## Who we are\nWe collect your **name** and [email](/contact) only.',
            isPublished: true,
          },
        });
      });
    const html = (await get('/privacy-policy')).text;
    assert.equal(titleOf(html), 'Privacy Policy · Aroma House');
    assert.equal(metaOf(html, 'description'), 'We collect your name and email only.');
  });
});

describe('status codes and search-engine rules', () => {
  test('hidden or unknown pages answer 404 and are never listed', async () => {
    for (const url of [
      '/products/draft-solvent',
      '/products/no-such',
      '/blog/no-such',
      '/terms',
      '/no-such-page',
    ]) {
      const res = await get(url);
      assert.equal(res.status, 404, url);
      assert.equal(metaOf(res.text, 'robots'), 'noindex', url);
      assert.match(
        res.headers['content-type'],
        /text\/html/,
        `${url}: the website shows its own page`,
      );
    }
  });

  test('private pages open (200) but are marked "do not list"', async () => {
    for (const url of [
      '/admin',
      '/admin/orders',
      '/account/orders',
      '/cart',
      '/checkout',
      '/login',
    ]) {
      const res = await get(url);
      assert.equal(res.status, 200, url);
      assert.equal(metaOf(res.text, 'robots'), 'noindex', url);
    }
  });

  test('built files are cached for a year; other files for an hour; missing files 404', async () => {
    const asset = await get('/assets/index-abc123.js');
    assert.equal(asset.status, 200);
    assert.equal(asset.headers['cache-control'], 'public, max-age=31536000, immutable');
    assert.equal((await get('/favicon.svg')).headers['cache-control'], 'public, max-age=3600');
    assert.equal((await get('/assets/old-999.js')).status, 404);
    assert.equal((await get('/logo.png')).status, 404);
  });

  test('the API is unaffected: JSON answers, JSON 404s', async () => {
    const health = await get('/api/v1/health');
    assert.equal(health.status, 200);
    assert.match(health.headers['content-type'], /json/);
    const missing = await get('/api/v1/no-such-thing');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.success, false);
  });

  test('sitemap.xml lists only what visitors can open', async () => {
    await prisma.blogPost.create({
      data: { title: 'Draft', slug: 'draft-post', content: 'x', status: 'DRAFT' },
    });
    const res = await get('/sitemap.xml');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /xml/);
    const xml = res.text;
    assert.ok(xml.includes('<loc>http://localhost:5173/products/acetone</loc>'));
    assert.ok(xml.includes('<loc>http://localhost:5173/products?category=solvents</loc>'));
    assert.ok(xml.includes('<loc>http://localhost:5173/home</loc>'));
    assert.equal(
      xml.includes('<loc>http://localhost:5173/</loc>'),
      false,
      'the root only redirects',
    );
    for (const hidden of ['draft-solvent', 'draft-post', '/terms', '/admin']) {
      assert.equal(xml.includes(hidden), false, hidden);
    }
  });

  test('robots.txt keeps accounts, cart, admin and the API out and points to the sitemap', async () => {
    const res = await get('/robots.txt');
    assert.match(res.headers['content-type'], /text\/plain/);
    for (const line of [
      'Disallow: /admin',
      'Disallow: /account',
      'Disallow: /cart',
      'Disallow: /api/',
    ]) {
      assert.ok(res.text.includes(line), line);
    }
    assert.ok(res.text.includes('Sitemap: http://localhost:5173/sitemap.xml'));
  });

  test('the browser security policy allows our files and Cloudinary photos only', async () => {
    const csp = (await get('/products/acetone')).headers['content-security-policy'];
    assert.ok(csp.includes("default-src 'self'"));
    assert.ok(csp.includes("img-src 'self' data: https://res.cloudinary.com"));
    assert.ok(csp.includes("script-src 'self'"));
    assert.equal(csp.includes('upgrade-insecure-requests'), false, 'not on plain http');
  });

  test('without a built website the server is API only (pages 404 as JSON)', async () => {
    const res = await request(apiOnly).get('/products/acetone');
    assert.equal(res.status, 404);
    assert.match(res.headers['content-type'], /json/);
    assert.equal((await request(apiOnly).get('/robots.txt')).status, 200);
  });
});

describe('preview images', () => {
  test('Cloudinary photos are resized for previews; other addresses kept', () => {
    assert.equal(
      previewImage('https://res.cloudinary.com/x/image/upload/v2/a/b.webp'),
      'https://res.cloudinary.com/x/image/upload/f_jpg,q_auto,w_1200,c_limit/v2/a/b.webp',
    );
    assert.equal(previewImage('https://cdn.example/a.jpg'), 'https://cdn.example/a.jpg');
    assert.equal(previewImage('/hero.jpg'), 'http://localhost:5173/hero.jpg');
    assert.equal(previewImage(null), null);
  });
});
