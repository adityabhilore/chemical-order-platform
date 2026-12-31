// Phase 9.5 production readiness: answers are compressed, and the server refuses to start
// with settings that would be unsafe or broken in production (fail fast, with a clear
// message, instead of failing later in front of customers).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const SERVER_DIR = new URL('..', import.meta.url);
after(() => prisma.$disconnect());

describe('compression', () => {
  const dist = mkdtempSync(path.join(tmpdir(), 'bhilore-gzip-'));
  writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>x</title>');
  writeFileSync(path.join(dist, 'big.js'), `console.log(${JSON.stringify('a'.repeat(20_000))})`);
  const app = createApp({ websiteDir: dist });
  after(() => rmSync(dist, { recursive: true, force: true }));

  test('large files are sent gzip-compressed when the browser accepts it', async () => {
    const res = await request(app).get('/big.js').set('Accept-Encoding', 'gzip');
    assert.equal(res.status, 200);
    assert.equal(res.headers['content-encoding'], 'gzip');
    assert.ok(res.text.startsWith('console.log("aaaa'), 'the content is unchanged after unzipping');
  });

  test('not compressed when the browser does not ask for it', async () => {
    const res = await request(app).get('/big.js').set('Accept-Encoding', 'identity');
    assert.equal(res.headers['content-encoding'], undefined);
  });
});

/** Starts only the settings check in a separate process, with extra settings. */
function checkSettings(extra) {
  const result = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "await import('./src/config/env.js'); console.log('SETTINGS OK')",
    ],
    { cwd: SERVER_DIR, env: { ...process.env, ...extra }, encoding: 'utf8' },
  );
  return { code: result.status, output: `${result.stdout}${result.stderr}` };
}

describe('the server refuses unsafe production settings', () => {
  const production = { NODE_ENV: 'production', COOKIE_SECURE: 'true', SERVE_WEBSITE: 'false' };

  test('valid production settings start', () => {
    const { code, output } = checkSettings(production);
    assert.equal(code, 0, output);
    assert.match(output, /SETTINGS OK/);
  });

  test('cookies must be HTTPS-only in production', () => {
    const { code, output } = checkSettings({ ...production, COOKIE_SECURE: 'false' });
    assert.equal(code, 1);
    assert.match(output, /COOKIE_SECURE cannot be false in production/);
  });

  test('a short login-token secret is refused', () => {
    const { code, output } = checkSettings({ ...production, JWT_ACCESS_SECRET: 'too-short' });
    assert.equal(code, 1);
    assert.match(output, /JWT_ACCESS_SECRET must be at least 32 characters/);
  });

  test('serving the website without a build is refused', () => {
    const { code, output } = checkSettings({
      ...production,
      SERVE_WEBSITE: 'true',
      WEBSITE_DIR: path.join(tmpdir(), 'no-such-build-folder'),
    });
    assert.equal(code, 1);
    assert.match(output, /The built website was not found/);
  });

  test('an impossible proxy count is refused', () => {
    const { code, output } = checkSettings({ ...production, TRUST_PROXY: 'lots' });
    assert.equal(code, 1);
    assert.match(output, /TRUST_PROXY/);
  });
});
