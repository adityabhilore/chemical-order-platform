// Serves the built website from this server (decision D-068):
// - /assets/*, favicon …  the files Vite built (long cache: their names change on every build)
// - any other page        index.html with that page's title, description and preview tags
//                         (404 status for unknown pages, "noindex" for private ones)
// - /robots.txt, /sitemap.xml   for search engines (always available)
import { readFileSync } from 'node:fs';
import path from 'node:path';
import express, { Router } from 'express';
import { env } from '../../config/env.js';
import { pageLimiter } from '../../middleware/security.js';
import { pageMeta } from './pageMeta.js';
import { renderPage } from './renderPage.js';
import { robotsTxt, sitemapXml } from './sitemap.js';

const YEAR = 365 * 24 * 60 * 60;

/** @param {{ dir: string | null }} options  dir = the built website, or null (API only) */
export function websiteRoutes({ dir }) {
  const router = Router();

  router.get('/robots.txt', (_req, res) => {
    res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(robotsTxt());
  });
  router.get('/sitemap.xml', async (_req, res) => {
    res
      .type('application/xml')
      .set('Cache-Control', 'public, max-age=3600')
      .send(await sitemapXml());
  });

  if (!dir) return router;

  const template = readFileSync(path.join(dir, 'index.html'), 'utf8');

  router.use(
    express.static(dir, {
      index: false, // pages always go through the handler below (titles, previews)
      setHeaders(res, filePath) {
        const hashed = filePath.includes(`${path.sep}assets${path.sep}`);
        res.set(
          'Cache-Control',
          hashed ? `public, max-age=${YEAR}, immutable` : 'public, max-age=3600',
        );
      },
    }),
  );

  // Opening the website shows the home page, which lives at /home (D-073).
  // Temporary (302) so the choice can change without browsers remembering it.
  router.get('/', (req, res) => {
    const query = req.originalUrl.indexOf('?');
    res.redirect(302, `/home${query === -1 ? '' : req.originalUrl.slice(query)}`);
  });

  router.get('/{*page}', pageLimiter, async (req, res, next) => {
    // The API and missing files (e.g. /assets/old.js, /logo.png) are not pages
    if (req.path.startsWith('/api/') || path.extname(req.path)) return next();

    const url = new URL(req.originalUrl, 'http://placeholder');
    let html = template;
    let status = 200;
    try {
      const meta = await pageMeta(url.pathname.replace(/\/+$/, '') || '/', url.searchParams);
      html = renderPage(template, meta);
      status = meta.status;
    } catch (error) {
      // Database down or similar: still send the website (it shows its own error state)
      console.error(`[website] could not prepare ${req.path}:`, error.message);
    }
    res.status(status).set('Cache-Control', 'no-cache');
    if (env.SEARCH_ENGINES === 'block') res.set('X-Robots-Tag', 'noindex');
    res.type('html').send(html);
  });

  return router;
}
