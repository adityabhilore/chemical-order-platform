// Shared settings for the browser tests. Every address and folder lives here, so the
// test scripts contain no machine-specific paths.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);

/**
 * One test server, set up like production (decision D-068): Node serves the built website
 * and the API on the same port.
 */
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5174);
export const BASE = `http://localhost:${WEB_PORT}`;
export const API = `${BASE}/api/v1`;

/** The admin account the test API creates on every reset. Test database only. */
export const ADMIN = { email: 'admin@example.com', password: 'AdminPass123' };

/** Everything the tests write (screenshots, fake mailbox) goes here; ignored by git. */
export const OUTPUT_DIR = new URL('../.output/', import.meta.url);
export const OUTBOX_FILE = new URL('outbox.json', OUTPUT_DIR);

/** Emails the test API "sent" (it writes them here instead of sending them). */
export const outbox = () => JSON.parse(readFileSync(OUTBOX_FILE, 'utf8'));

/** Folder for one suite's screenshots, e.g. shotsDir('order-flow'). */
export function shotsDir(name) {
  const dir = new URL(`shots/${name}/`, OUTPUT_DIR);
  mkdirSync(dir, { recursive: true });
  return decodeURIComponent(dir.pathname).replace(/^\/([A-Za-z]:)/, '$1');
}

/**
 * Screen widths every audit checks (CSS px). 320 = WCAG 1.4.10 "reflow" (also a 1280 px
 * screen zoomed to 400 %); 360 = small phones; 768 tablet; 1024 small laptop; 1280 desktop.
 * AUDIT_WIDTHS=360,1280 runs fewer while working on a page.
 */
export const AUDIT_WIDTHS = (process.env.AUDIT_WIDTHS ?? '320,360,768,1024,1280')
  .split(',')
  .map(Number);

/** axe rule sets: WCAG 2.0, 2.1 and 2.2 level A + AA, plus axe's best practices. */
export const AXE_TAGS = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22a',
  'wcag22aa',
  'best-practice',
];

/** axe-core (accessibility checker) source, injected into pages by the audits. */
export const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

/**
 * Starts the browser. Uses the installed Microsoft Edge by default (nothing to download);
 * E2E_BROWSER=chrome uses Google Chrome instead.
 */
export function launchBrowser() {
  return chromium.launch({ channel: process.env.E2E_BROWSER ?? 'msedge', headless: true });
}

/**
 * Browser for the accessibility audits. The website's security policy (CSP) rightly blocks
 * injected scripts, and the axe checker is injected, so only audit pages skip that policy.
 * The user-journey tests (flows/) keep the real policy, so they still catch anything it
 * would break for customers.
 */
export async function launchAuditBrowser() {
  const browser = await launchBrowser();
  const newContext = browser.newContext.bind(browser);
  browser.newContext = (options = {}) => newContext({ ...options, bypassCSP: true });
  return browser;
}

/**
 * Prints a suite's results and sets the exit code the runner reads.
 * results: lines starting with PASS / FAIL; errors: console or page errors (count as failures).
 */
export function finish(results, errors = []) {
  const failed = results.filter((line) => line.startsWith('FAIL')).length;
  console.log(results.join('\n'));
  console.log(`\n${results.length - failed}/${results.length} passed`);
  console.log(`Console/page errors: ${errors.length ? `\n${errors.join('\n')}` : 'none'}`);
  process.exitCode = failed || errors.length ? 1 : 0;
}

/** Same for the audits: `issues` = number of accessibility or layout problems found. */
export function finishAudit(lines, issues, errors = []) {
  console.log(lines.join('\n'));
  console.log(`\nIssues: ${issues}`);
  console.log(`Console/page errors: ${errors.length ? `\n${errors.join('\n')}` : 'none'}`);
  process.exitCode = issues || errors.length ? 1 : 0;
}
