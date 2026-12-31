// Formatted category descriptions (owner request, 19-12-2026): the admin editor sends
// HTML; the server keeps only the editor's own formatting, so nothing typed or pasted
// can run as code on the website.
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { cleanPageHtml, cleanRichText, richTextToPlain } from '../src/lib/richText.js';
import { prisma } from '../src/lib/prisma.js';
import { loginAs, resetDatabase, seedCatalogue } from './helpers.js';

const app = createApp();
const API = '/api/v1';
let admin;
let world;

beforeEach(async () => {
  await resetDatabase();
  world = await seedCatalogue();
  ({ agent: admin } = await loginAs(app));
});
after(() => prisma.$disconnect());

describe('the cleaner keeps formatting and removes everything else', () => {
  test('bold, italic, underline, lists, alignment, listed fonts and sizes survive', () => {
    const html =
      '<p style="text-align: center"><strong>Bold</strong> <em>italic</em> <u>under</u> <s>old</s></p>' +
      '<ul><li>one</li></ul><ol><li style="text-align: right">two</li></ol>' +
      '<p><span style="font-family: &quot;Times New Roman&quot;, Times, serif; font-size: 22px">big</span></p>';
    assert.equal(
      cleanRichText(html),
      '<p style="text-align:center"><strong>Bold</strong> <em>italic</em> <u>under</u> <s>old</s></p>' +
        '<ul><li>one</li></ul><ol><li style="text-align:right">two</li></ol>' +
        '<p><span style="font-family:&quot;Times New Roman&quot;, Times, serif;font-size:22px">big</span></p>',
    );
  });

  test('scripts, event handlers, links, images, frames and other styles are removed', () => {
    const html =
      '<p onclick="steal()">Hi<script>alert(1)</script></p><img src=x onerror="alert(1)">' +
      '<a href="javascript:alert(1)">click</a><iframe src="https://evil.example"></iframe>' +
      '<p><span style="color: red; font-size: 99px; background: url(x)">x</span></p>' +
      '<p style="position: fixed">y</p><style>body{display:none}</style>';
    const clean = cleanRichText(html);
    assert.equal(clean, '<p>Hi</p>click<p><span>x</span></p><p>y</p>');
    for (const bad of [
      'script',
      'onerror',
      'onclick',
      'javascript',
      'iframe',
      'img',
      'color',
      'fixed',
      'style>',
    ]) {
      assert.equal(clean.includes(bad), false, bad);
    }
  });

  test('an empty editor saves nothing; old plain text becomes safe paragraphs', () => {
    assert.equal(cleanRichText('<p></p>'), null);
    assert.equal(cleanRichText('<p><br></p><p>&nbsp;</p>'), null);
    assert.equal(cleanRichText('   '), null);
    assert.equal(
      cleanRichText('Lab solvents\n\nUse <b>gloves</b> & goggles'),
      '<p>Lab solvents</p><p>Use &lt;b&gt;gloves&lt;/b&gt; &amp; goggles</p>',
    );
    assert.equal(
      richTextToPlain('<p>A &amp; B</p><ul><li>one</li><li>two</li></ul>'),
      'A & B one two',
    );
  });
});

describe('categories in the admin and on the website', () => {
  test('saving a category stores the cleaned description; slug made from the name', async () => {
    const res = await admin.post(`${API}/admin/categories`).send({
      name: 'Essential Oils',
      description: '<p><strong>Pure</strong> oils<script>alert(1)</script></p>',
      isActive: 'false',
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.item.description, '<p><strong>Pure</strong> oils</p>');
    assert.equal(res.body.data.item.slug, 'essential-oils');
    assert.equal(res.body.data.item.isActive, false, '"Unpublished"');

    // Editing without a slug keeps the web address (links keep working)
    const edited = await admin
      .patch(`${API}/admin/categories/${res.body.data.item.id}`)
      .send({ name: 'Essential Oils India', description: '<p></p>', isActive: 'true' });
    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    assert.equal(edited.body.data.item.slug, 'essential-oils');
    assert.equal(edited.body.data.item.description, null);
    assert.equal(edited.body.data.item.isActive, true, '"Published"');
  });

  test('the website gets cleaned descriptions and no category images', async () => {
    await prisma.category.update({
      where: { id: world.category.id },
      data: {
        description: '<p style="text-align:center">Solvents <img src=x onerror=alert(1)></p>',
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/old.png',
      },
    });
    const res = await request(app).get(`${API}/catalogue/filters`);
    assert.equal(res.status, 200);
    const solvents = res.body.data.categories.find((c) => c.slug === 'solvents');
    assert.equal(solvents.description, '<p style="text-align:center">Solvents </p>');
    assert.equal('imageUrl' in solvents, false);
  });

  test('categories are listed A–Z in the admin', async () => {
    await prisma.category.createMany({
      data: [
        { name: 'Zeolites', slug: 'zeolites', sortOrder: 0 },
        { name: 'Acids', slug: 'acids', sortOrder: 9 },
      ],
    });
    const res = await admin.get(`${API}/admin/categories?pageSize=50&status=all`);
    const names = res.body.data.items.map((c) => c.name);
    assert.deepEqual(
      names,
      [...names].sort((a, b) => a.localeCompare(b)),
    );
  });
});

describe('font colour and highlight colour', () => {
  test('palette colours are kept (as #hex or rgb); any other colour is removed', () => {
    assert.equal(
      cleanRichText(
        '<p><span style="color: #B91C1C; background-color: rgb(254, 240, 138)">ok</span></p>',
      ),
      '<p><span style="color:#B91C1C;background-color:rgb(254, 240, 138)">ok</span></p>',
    );
    assert.equal(
      cleanRichText('<p><span style="color: #ff0000; background-color: black">x</span></p>'),
      '<p><span>x</span></p>',
    );
    assert.equal(
      cleanRichText('<p><span style="background-color: #fef08a; background: url(x)">y</span></p>'),
      '<p><span style="background-color:#fef08a">y</span></p>',
    );
  });
});

describe('information pages (Admin > Pages & policies)', () => {
  test('pages also keep headings, quotes and safe links', () => {
    assert.equal(
      cleanPageHtml(
        '<h2 style="text-align: center">Returns</h2><h3>Opened packs</h3>' +
          '<blockquote><p>Keep the invoice.</p></blockquote>' +
          '<p><a href="https://example.com/x" target="_self" onclick="evil()">Rules</a> · ' +
          '<a href="/contact">Contact us</a> · <a href="mailto:help@example.com">Email</a></p>',
      ),
      '<h2 style="text-align:center">Returns</h2><h3>Opened packs</h3>' +
        '<blockquote><p>Keep the invoice.</p></blockquote>' +
        '<p><a href="https://example.com/x" target="_blank" rel="noopener noreferrer nofollow">Rules</a> · ' +
        '<a href="/contact">Contact us</a> · <a href="mailto:help@example.com">Email</a></p>',
    );
  });

  test('unsafe links lose the link but keep the words; h1, images and scripts go', () => {
    const cleaned = cleanPageHtml(
      '<h1>Big</h1><p><a href="javascript:alert(1)">Click</a> <a href="//evil.example">Away</a></p>' +
        '<img src="x" onerror="alert(1)"><script>alert(1)</script>',
    );
    assert.equal(cleaned, 'Big<p><a>Click</a> <a>Away</a></p>');
    assert.doesNotMatch(cleaned, /javascript|evil|script|img/);
  });

  test('pages written with the old text marks are turned into formatting', () => {
    assert.equal(
      cleanPageHtml('## What we collect\nYour **name** and email.\n\n- Orders\n- Addresses'),
      '<h2>What we collect</h2><p>Your <strong>name</strong> and email.</p>' +
        '<ul><li><p>Orders</p></li><li><p>Addresses</p></li></ul>',
    );
    assert.equal(cleanPageHtml(''), '');
    assert.equal(cleanPageHtml('<p></p>'), '');
  });

  test('saved pages come back cleaned; an empty editor cannot be published', async () => {
    const send = (body) => admin.patch(`${API}/admin/site/pages/PRIVACY`).send(body);
    const empty = await send({ content: '<p></p>', isPublished: true });
    assert.equal(empty.status, 400, JSON.stringify(empty.body));
    assert.equal(empty.body.error.details[0].field, 'content');

    const saved = await send({
      title: 'Privacy Policy',
      content: '<h2>What we collect</h2><p onclick="x()">Your <strong>name</strong>.</p>',
      isPublished: true,
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const html = '<h2>What we collect</h2><p>Your <strong>name</strong>.</p>';
    assert.equal(saved.body.data.page.content, html);
    const page = (await request(app).get(`${API}/site/pages/privacy-policy`)).body.data.page;
    assert.equal(page.content, html);
    const list = (await admin.get(`${API}/admin/site/pages`)).body.data.pages;
    assert.equal(list.find((p) => p.key === 'PRIVACY').length, 'What we collect Your name.'.length);

    // Making a word bold changes the text: "Last updated" moves
    const stamp = saved.body.data.page.contentUpdatedAt;
    await new Promise((resolve) => setTimeout(resolve, 20));
    const same = await send({ content: html });
    assert.equal(same.body.data.page.contentUpdatedAt, stamp);
    const bolder = await send({
      content: html.replace('What we collect', '<em>What</em> we collect'),
    });
    assert.ok(bolder.body.data.page.contentUpdatedAt > stamp);
  });
});
