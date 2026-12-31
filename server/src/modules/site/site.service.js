// Site settings (brand, contact details, home page text) and information pages
// (About, policies). Decisions D-062 and D-063.
//
// There is exactly ONE settings row (id = 1, enforced by a database check). It and the five
// page rows are created by the migration; ensureRows() re-creates them if they are missing
// (e.g. an emptied test database), so the site never breaks because a row is absent.
import { cleanPageHtml, richTextToPlain } from '../../lib/richText.js';
import { CONTENT_PAGES } from '@bhilore/shared/constants/content';
import { removeFilesQuietly, storeFile } from '../../lib/fileStorage.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';

const SETTINGS_ID = 1;

/** Fields that never leave the server publicly (file ids, who edited). */
const PUBLIC_SETTINGS = {
  brandName: true,
  tagline: true,
  logoUrl: true,
  phone: true,
  whatsappNumber: true,
  email: true,
  addressLine: true,
  city: true,
  state: true,
  pincode: true,
  mapUrl: true,
  openingHours: true,
  gstin: true,
  instagramUrl: true,
  facebookUrl: true,
  linkedinUrl: true,
  youtubeUrl: true,
  xUrl: true,
  announcement: true,
  heroTitle: true,
  heroSubtitle: true,
  heroImageUrl: true,
  heroImageAlt: true,
  highlights: true,
  updatedAt: true,
};

const ADMIN_SETTINGS = {
  ...PUBLIC_SETTINGS,
  updatedBy: { select: { id: true, name: true } },
};

const IMAGE_FIELDS = {
  logo: { urlField: 'logoUrl', idField: 'logoPublicId', folder: 'site' },
  'hero-image': { urlField: 'heroImageUrl', idField: 'heroImagePublicId', folder: 'site' },
};

const pageByKey = new Map(CONTENT_PAGES.map((page) => [page.key, page]));
const pageBySlug = new Map(CONTENT_PAGES.map((page) => [page.slug, page]));

let rowsChecked = false;

/** Creates the settings row and the fixed information pages if missing (empty database). */
export async function ensureRows() {
  if (rowsChecked) return;
  await prisma.siteSettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID },
    update: {},
  });
  await prisma.contentPage.createMany({
    data: CONTENT_PAGES.map(({ key, title }) => ({ key, title })),
    skipDuplicates: true,
  });
  rowsChecked = process.env.NODE_ENV !== 'test'; // tests empty the tables between cases
}

const withSlug = (page) => ({ ...page, slug: pageByKey.get(page.key)?.slug });

// --- Public ---------------------------------------------------------------------

/** GET /api/v1/site: everything the storefront layout needs in one request. */
export async function getPublicSite() {
  await ensureRows();
  const [settings, pages] = await Promise.all([
    prisma.siteSettings.findUnique({ where: { id: SETTINGS_ID }, select: PUBLIC_SETTINGS }),
    prisma.contentPage.findMany({
      where: { isPublished: true },
      select: { key: true, title: true },
    }),
  ]);
  const order = CONTENT_PAGES.map((page) => page.key);
  pages.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  return { settings, pages: pages.map(withSlug) };
}

/** GET /api/v1/site/pages/:slug: one PUBLISHED page; drafts answer 404 like a missing page. */
export async function getPublicPage(slug) {
  const known = pageBySlug.get(slug);
  const page = known
    ? await prisma.contentPage.findFirst({
        where: { key: known.key, isPublished: true },
        select: { key: true, title: true, content: true, contentUpdatedAt: true },
      })
    : null;
  if (!page) throw new AppError(404, 'This page is not available.', { code: 'NOT_FOUND' });
  return { page: withSlug({ ...page, content: cleanPageHtml(page.content) }) };
}

/** Brand name for emails (falls back to the default if the row is missing). */
export async function getBrandName() {
  const row = await prisma.siteSettings.findUnique({
    where: { id: SETTINGS_ID },
    select: { brandName: true },
  });
  return row?.brandName ?? 'Bhilore';
}

// --- Admin ----------------------------------------------------------------------

export async function getSettings() {
  await ensureRows();
  return prisma.siteSettings.findUnique({ where: { id: SETTINGS_ID }, select: ADMIN_SETTINGS });
}

export async function updateSettings(data, userId) {
  await ensureRows();
  return prisma.siteSettings.update({
    where: { id: SETTINGS_ID },
    data: { ...data, updatedById: userId },
    select: ADMIN_SETTINGS,
  });
}

/** Upload: store the file, save the row, then delete the replaced file (no orphans). */
export async function setImage(which, file, userId) {
  const { urlField, idField, folder } = IMAGE_FIELDS[which];
  await ensureRows();
  const existing = await prisma.siteSettings.findUnique({
    where: { id: SETTINGS_ID },
    select: { [idField]: true },
  });
  const stored = await storeFile(file.buffer, { kind: 'image', folder });
  let updated;
  try {
    updated = await prisma.siteSettings.update({
      where: { id: SETTINGS_ID },
      data: { [urlField]: stored.url, [idField]: stored.publicId, updatedById: userId },
      select: ADMIN_SETTINGS,
    });
  } catch (error) {
    await removeFilesQuietly([{ publicId: stored.publicId, kind: 'image' }]);
    throw error;
  }
  await removeFilesQuietly([{ publicId: existing?.[idField], kind: 'image' }]);
  return updated;
}

export async function removeImage(which, userId) {
  const { urlField, idField } = IMAGE_FIELDS[which];
  await ensureRows();
  const existing = await prisma.siteSettings.findUnique({
    where: { id: SETTINGS_ID },
    select: { [idField]: true },
  });
  const updated = await prisma.siteSettings.update({
    where: { id: SETTINGS_ID },
    data: { [urlField]: null, [idField]: null, updatedById: userId },
    select: ADMIN_SETTINGS,
  });
  await removeFilesQuietly([{ publicId: existing?.[idField], kind: 'image' }]);
  return updated;
}

export const IMAGE_ROUTES = Object.keys(IMAGE_FIELDS);

export async function listPages() {
  await ensureRows();
  const pages = await prisma.contentPage.findMany({
    select: {
      key: true,
      title: true,
      isPublished: true,
      updatedAt: true,
      contentUpdatedAt: true,
      content: true,
    },
  });
  const order = CONTENT_PAGES.map((page) => page.key);
  return pages
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
    .map(({ content, ...page }) => ({
      ...withSlug(page),
      length: richTextToPlain(cleanPageHtml(content)).length, // words, not formatting codes
    }));
}

function knownKey(key) {
  if (!pageByKey.has(key)) {
    throw new AppError(404, 'This page was not found.', { code: 'NOT_FOUND' });
  }
}

export async function getPage(key) {
  knownKey(key);
  await ensureRows();
  const page = await prisma.contentPage.findUnique({ where: { key } });
  return withSlug({ ...page, content: cleanPageHtml(page.content) });
}

export async function updatePage(key, data) {
  knownKey(key);
  await ensureRows();
  const current = await prisma.contentPage.findUnique({
    where: { key },
    select: { content: true },
  });
  // Formatted text from the editor: only safe formatting is kept (server/src/lib/richText.js)
  if (data.content !== undefined) data.content = cleanPageHtml(data.content);
  const before = cleanPageHtml(current?.content);
  const content = data.content ?? before;
  if (data.isPublished && !richTextToPlain(content)) {
    throw new AppError(400, 'Write the page text before publishing it.', {
      code: 'VALIDATION_ERROR',
      details: [{ field: 'content', message: 'Write the page text before publishing it' }],
    });
  }
  // "Last updated" for visitors moves only when the text itself changes.
  const textChanged = data.content !== undefined && data.content !== before;
  const page = await prisma.contentPage.update({
    where: { key },
    data: textChanged ? { ...data, contentUpdatedAt: new Date() } : data,
  });
  return withSlug({ ...page, content: cleanPageHtml(page.content) });
}
