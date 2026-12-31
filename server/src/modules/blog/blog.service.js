// Blog posts (decision D-064). Admin writes posts as drafts and publishes them; the
// public site only ever sees PUBLISHED posts. Content is plain text with a small set of
// formatting marks (headings, lists, bold, links) that the website turns into safe
// elements itself: no HTML from the database is ever put into a page.
import { z } from 'zod';
import { paginate } from '../../lib/listQuery.js';
import { removeFilesQuietly, storeFile } from '../../lib/fileStorage.js';
import { prisma } from '../../lib/prisma.js';
import { resolveSlug } from '../../lib/slug.js';
import { AppError } from '../../utils/AppError.js';

const notFound = () => new AppError(404, 'This blog post was not found.', { code: 'NOT_FOUND' });

const AUTHOR = { select: { id: true, name: true } };

// --- Public ---------------------------------------------------------------------

const PUBLIC_CARD = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  coverImageUrl: true,
  coverImageAlt: true,
  tags: true,
  publishedAt: true,
};

export const publicListQuery = z.object({
  tag: z.string().trim().toLowerCase().max(30).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(24).default(9),
});

export async function listPublished({ tag, page, pageSize }) {
  const where = { status: 'PUBLISHED', ...(tag && { tags: { has: tag } }) };
  return paginate(prisma.blogPost, {
    where,
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
    select: PUBLIC_CARD,
    page,
    pageSize,
  });
}

export async function getPublished(slug) {
  const post = await prisma.blogPost.findFirst({
    where: { slug, status: 'PUBLISHED' },
    select: { ...PUBLIC_CARD, content: true, updatedAt: true },
  });
  if (!post) throw new AppError(404, 'This article is not available.', { code: 'NOT_FOUND' });
  // Up to three other recent posts for "More articles"
  const more = await prisma.blogPost.findMany({
    where: { status: 'PUBLISHED', NOT: { id: post.id } },
    orderBy: { publishedAt: 'desc' },
    take: 3,
    select: PUBLIC_CARD,
  });
  return { post, more };
}

// --- Admin ----------------------------------------------------------------------

export const adminListQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['all', 'DRAFT', 'PUBLISHED']).default('all'),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export async function listPosts({ q, status, page, pageSize }) {
  const where = {
    ...(status !== 'all' && { status }),
    ...(q && {
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { slug: { contains: q, mode: 'insensitive' } },
        { tags: { has: q.toLowerCase() } },
      ],
    }),
  };
  return paginate(prisma.blogPost, {
    where,
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    select: { ...PUBLIC_CARD, status: true, updatedAt: true, author: AUTHOR },
    page,
    pageSize,
  });
}

async function findOrThrow(id) {
  const post = await prisma.blogPost.findUnique({ where: { id }, include: { author: AUTHOR } });
  if (!post) throw notFound();
  return post;
}

export const getPost = findOrThrow;

export async function createPost(data, userId) {
  const slug = await resolveSlug(prisma.blogPost, { slug: data.slug, name: data.title });
  return prisma.blogPost.create({
    data: { ...data, slug, tags: data.tags ?? [], authorId: userId },
    include: { author: AUTHOR },
  });
}

export async function updatePost(id, data) {
  const existing = await findOrThrow(id);
  if (data.slug !== undefined || data.title !== undefined) {
    // An empty slug keeps the current web address (links already shared keep working)
    data.slug = data.slug
      ? await resolveSlug(prisma.blogPost, { slug: data.slug, name: data.title, excludeId: id })
      : existing.slug;
  }
  if (existing.status === 'PUBLISHED' && data.content !== undefined && !data.content.trim()) {
    throw new AppError(400, 'A published post needs text. Move it to drafts first.', {
      code: 'VALIDATION_ERROR',
      details: [{ field: 'content', message: 'A published post needs text' }],
    });
  }
  return prisma.blogPost.update({ where: { id }, data, include: { author: AUTHOR } });
}

/** Publish keeps the first publish date (so re-publishing does not move a post to the top). */
export async function setStatus(id, { status }) {
  const existing = await findOrThrow(id);
  if (status === 'PUBLISHED' && !existing.content.trim()) {
    throw new AppError(400, 'Write the post before publishing it.', {
      code: 'VALIDATION_ERROR',
      details: [{ field: 'content', message: 'Write the post before publishing it' }],
    });
  }
  return prisma.blogPost.update({
    where: { id },
    data: {
      status,
      ...(status === 'PUBLISHED' && !existing.publishedAt && { publishedAt: new Date() }),
    },
    include: { author: AUTHOR },
  });
}

export async function deletePost(id) {
  const existing = await findOrThrow(id);
  await prisma.blogPost.delete({ where: { id } });
  await removeFilesQuietly([{ publicId: existing.coverImagePublicId, kind: 'image' }]);
}

export async function setCover(id, file) {
  const existing = await findOrThrow(id);
  const stored = await storeFile(file.buffer, { kind: 'image', folder: 'blog' });
  let updated;
  try {
    updated = await prisma.blogPost.update({
      where: { id },
      data: { coverImageUrl: stored.url, coverImagePublicId: stored.publicId },
      include: { author: AUTHOR },
    });
  } catch (error) {
    await removeFilesQuietly([{ publicId: stored.publicId, kind: 'image' }]);
    throw error;
  }
  await removeFilesQuietly([{ publicId: existing.coverImagePublicId, kind: 'image' }]);
  return updated;
}

export async function removeCover(id) {
  const existing = await findOrThrow(id);
  const updated = await prisma.blogPost.update({
    where: { id },
    data: { coverImageUrl: null, coverImagePublicId: null },
    include: { author: AUTHOR },
  });
  await removeFilesQuietly([{ publicId: existing.coverImagePublicId, kind: 'image' }]);
  return updated;
}
