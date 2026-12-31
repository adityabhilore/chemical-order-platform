// Builds the Express application (middleware + routes) without starting it.
// Keeping this separate from server.js lets tests import the app directly.
import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { notFound } from './middleware/notFound.js';
import { apiLimiter, sameOriginWrites } from './middleware/security.js';
import { errorHandler } from './middleware/errorHandler.js';
import { websiteRoutes } from './modules/website/website.routes.js';

/**
 * @param {{ websiteDir?: string | null }} [options]  the built website to serve, or null for
 *   API only. Default: from SERVE_WEBSITE / WEBSITE_DIR (tests pass their own).
 */
export function createApp({ websiteDir = env.SERVE_WEBSITE ? env.WEBSITE_DIR : null } = {}) {
  const app = express();

  // Behind a load balancer / reverse proxy (AWS) this finds each visitor's real address
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  // Security headers. The Content-Security-Policy tells browsers which sources the
  // website may load: only our own files, plus product photos from Cloudinary.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
          // Only over HTTPS: on http://localhost it would break the local production run
          upgradeInsecureRequests: env.COOKIE_SECURE ? [] : null,
        },
      },
    }),
  );

  // Only our own frontend(s) may call the API from a browser, with cookies
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    }),
  );

  // Smaller answers: pages, scripts and JSON are sent gzip-compressed when the browser
  // accepts it (typically 70-80% less data on mobile networks)
  app.use(compression());

  // Body parsing with sensible size limits (file uploads go to Cloudinary, not here)
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Request logging: readable in development, compact in production
  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  }

  // General rate limit + refuse data-changing requests from other websites (CSRF)
  app.use('/api', apiLimiter, sameOriginWrites);

  app.use('/api/v1', apiRoutes);

  // The website itself (production), sitemap.xml and robots.txt (decision D-068)
  app.use(websiteRoutes({ dir: websiteDir }));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
