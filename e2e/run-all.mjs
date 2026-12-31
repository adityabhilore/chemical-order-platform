// Runs every browser test with one command:   cd e2e && node --run test
//
// 1. builds the website (skip with --no-build),
// 2. starts one private test server on port 5174 that serves the built website and the
//    API, like production (D-068), with the TEST database and a fake mailbox. Your own
//    servers on 5000 / 5173 are never touched,
// 3. runs the groups below; each group starts from an EMPTY test database,
// 4. prints one line per suite and a total, stops its server, and exits with
//    code 1 if anything failed.
//
// Run only some groups:  node run-all.mjs orders site   (names from GROUPS below)
// Full output of each suite: e2e/.output/logs/<suite>.log; screenshots: e2e/.output/shots/
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import { BASE, OUTPUT_DIR, WEB_PORT } from './lib/config.mjs';

const require = createRequire(import.meta.url);
const ROOT = new URL('../', import.meta.url);
const toPath = (url) => decodeURIComponent(url.pathname).replace(/^\/([A-Za-z]:)/, '$1');
const SERVER_DIR = toPath(new URL('server/', ROOT));
const CLIENT_DIR = toPath(new URL('client/', ROOT));
const E2E_DIR = toPath(new URL('./', import.meta.url));
const LOG_DIR = new URL('logs/', OUTPUT_DIR);
const VITE = toPath(
  new URL('bin/vite.js', `file:///${require.resolve('vite/package.json').replaceAll('\\', '/')}`),
);

const RESET = { setup: 'lib/reset-db.mjs', cwd: SERVER_DIR };
const SEED = { setup: 'lib/seed.mjs' };

/** Each group starts from an empty test database; steps run in order. */
const GROUPS = {
  auth: [RESET, 'flows/auth-flow.mjs'],
  catalogue: [
    RESET,
    'flows/catalogue-flow.mjs',
    'audits/audit-admin-catalogue.mjs',
    SEED,
    'flows/public-flow.mjs',
    'audits/audit-public-catalogue.mjs',
  ],
  orders: [
    RESET,
    { ...SEED, args: ['--whatsapp'] },
    'flows/order-flow.mjs',
    'audits/audit-cart-account.mjs',
    'audits/audit-cart-menu.mjs',
  ],
  admin: [RESET, SEED, 'flows/admin-orders-flow.mjs', 'audits/audit-admin-orders.mjs'],
  site: [RESET, SEED, 'flows/site-content-flow.mjs', 'audits/audit-site-content.mjs'],
  // Phase 9.6: pages and menus no other audit opens, keyboard use, text spacing
  final: [RESET, SEED, 'audits/audit-final.mjs'],
};

const args = process.argv.slice(2);
const skipBuild = args.includes('--no-build');
const chosen = args.filter((arg) => !arg.startsWith('--'));
const unknown = chosen.filter((name) => !GROUPS[name]);
if (unknown.length) {
  console.error(`Unknown group: ${unknown.join(', ')}. Groups: ${Object.keys(GROUPS).join(', ')}`);
  process.exit(2);
}
const groups = chosen.length ? chosen : Object.keys(GROUPS);

// ---- helpers ------------------------------------------------------------------------------
const children = new Set();

function run(command, commandArgs, { cwd, env, timeoutMs = 5 * 60_000, logName } = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, commandArgs, { cwd, env: { ...process.env, ...env } });
    children.add(child);
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    const timer = setTimeout(() => {
      output += `\n[run-all] stopped after ${timeoutMs / 1000} s (timeout)`;
      child.kill();
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      children.delete(child);
      if (logName) writeFileSync(new URL(`${logName}.log`, LOG_DIR), output);
      resolve({ code, output });
    });
  });
}

function startServer(name, command, commandArgs, { cwd, env = {} }) {
  const child = spawn(command, commandArgs, { cwd, env: { ...process.env, ...env } });
  children.add(child);
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  child.on('close', () => {
    children.delete(child);
    writeFileSync(new URL(`${name}.log`, LOG_DIR), output);
  });
  return child;
}

function portInUse(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => socket.end(() => resolve(true)));
    socket.once('error', () => resolve(false));
  });
}

async function waitFor(url, what, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`${what} did not start within ${timeoutMs / 1000} s (see e2e/.output/logs)`);
}

function stopAll() {
  for (const child of children) child.kill();
}
process.on('SIGINT', () => {
  stopAll();
  process.exit(130);
});

/** "67/68 passed" or "Issues: 2" from a suite's output, for the summary line. */
function summaryOf(output) {
  const passed = output.match(/^(\d+)\/(\d+) passed$/m);
  if (passed) return `${passed[1]}/${passed[2]} checks passed`;
  const issues = output.match(/^Issues: (\d+)$/m);
  if (issues) return `${issues[1]} accessibility/layout issues`;
  return 'no result line (crashed?)';
}

// ---- main ---------------------------------------------------------------------------------
mkdirSync(LOG_DIR, { recursive: true });
const started = Date.now();

if (await portInUse(WEB_PORT)) {
  console.error(
    `Port ${WEB_PORT} is already in use. Stop whatever runs there (or set E2E_WEB_PORT) and try again.`,
  );
  process.exit(2);
}

if (!skipBuild) {
  process.stdout.write('Building the website… ');
  const build = await run(process.execPath, [VITE, 'build'], { cwd: CLIENT_DIR, logName: 'build' });
  if (build.code !== 0) {
    console.log('FAILED (see e2e/.output/logs/build.log)');
    process.exit(1);
  }
  console.log('done');
}

// One Node server for the website and the API, exactly like production (D-068)
startServer('test-server', process.execPath, [`${E2E_DIR}lib/test-api.mjs`], { cwd: SERVER_DIR });

let failed = 0;
const rows = [];
try {
  await waitFor(`${BASE}/api/v1/health`, 'The test server');
  await waitFor(BASE, 'The website');
  console.log(`Test server (website + API) on ${WEB_PORT}. Groups: ${groups.join(', ')}\n`);

  for (const group of groups) {
    for (const step of GROUPS[group]) {
      if (typeof step === 'object') {
        const result = await run(
          process.execPath,
          [`${E2E_DIR}${step.setup}`, ...(step.args ?? [])],
          {
            cwd: step.cwd ?? E2E_DIR,
            timeoutMs: 60_000,
          },
        );
        if (result.code !== 0) {
          console.log(`[${group}] setup ${step.setup} FAILED:\n${result.output}`);
          failed += 1;
          break;
        }
        continue;
      }
      const name = step.replace(/^.*\//, '').replace(/\.mjs$/, '');
      const t0 = Date.now();
      const result = await run(process.execPath, [`${E2E_DIR}${step}`], {
        cwd: E2E_DIR,
        logName: name,
      });
      const ok = result.code === 0;
      if (!ok) failed += 1;
      const line = `${ok ? 'PASS' : 'FAIL'}  [${group}] ${name}: ${summaryOf(result.output)} (${Math.round((Date.now() - t0) / 1000)} s)`;
      rows.push(line);
      console.log(line);
      if (!ok) {
        const details = result.output
          .split('\n')
          .filter((l) => l.startsWith('FAIL') || /error|Error/.test(l))
          .slice(0, 12);
        if (details.length) console.log(`      ${details.join('\n      ')}`);
      }
    }
  }
} catch (error) {
  console.error(error.message);
  failed += 1;
} finally {
  stopAll();
}

const minutes = ((Date.now() - started) / 60_000).toFixed(1);
console.log(
  `\n${failed ? `${failed} suite(s) FAILED` : `All ${rows.length} suites passed`} in ${minutes} min. Logs: e2e/.output/logs/`,
);
process.exitCode = failed ? 1 : 0;
