// Shares this project on a public https address with ngrok, so a client can open it from
// their own computer or phone. Run from the repo root: npm run share
//
//   npm run share                  build the website, then share it
//   npm run share -- --no-build    reuse the last build (faster)
//
// One Node server serves the website and the API, as in production, on its own port (5050),
// so `npm run dev` can keep running. It uses the database in server/.env. No .env file is
// changed: the public address is passed to the server only while this script runs.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.SHARE_PORT || 5050);
const START_TIMEOUT_MS = 30_000;

const children = [];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
  setTimeout(() => process.exit(code), 500);
}

function fail(message) {
  if (stopping) return; // already closing: the first message is the real reason
  console.error(`\n❌ ${message}\n`);
  stop(1);
}

/** The real ngrok program. The npm version hides it behind a .cmd file Node cannot start. */
function findNgrok() {
  const exe = process.platform === 'win32' ? 'ngrok.exe' : 'ngrok';
  const candidates = [
    process.env.NGROK_PATH,
    process.env.APPDATA && path.join(process.env.APPDATA, 'npm/node_modules/ngrok/bin', exe),
    ...(process.env.PATH ?? '').split(path.delimiter).map((dir) => path.join(dir, exe)),
  ];
  return candidates.find((file) => file && existsSync(file));
}

function isPortBusy(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

function explainNgrokError(text) {
  if (/ERR_NGROK_(4018|105|107)\b/.test(text)) {
    return (
      'ngrok needs your account token (one time only).\n' +
      '   1. Sign up or log in: https://dashboard.ngrok.com\n' +
      '   2. Copy your token:   https://dashboard.ngrok.com/get-started/your-authtoken\n' +
      '   3. Run:               ngrok config add-authtoken YOUR_TOKEN\n' +
      '   Then run "npm run share" again.'
    );
  }
  if (/ERR_NGROK_(108|334)\b/.test(text)) {
    return 'ngrok is already running somewhere else on your account. Stop it, then try again.';
  }
  return `ngrok could not start: ${text}`;
}

/** Starts the tunnel and resolves with its public https address. */
function openTunnel(ngrok) {
  return new Promise((resolve, reject) => {
    const args = ['http', String(PORT), '--log=stdout', '--log-format=json'];
    const child = spawn(ngrok, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    children.push(child);

    let opened = false;
    let lastError = '';
    const readLine = (line) => {
      let entry = {};
      try {
        entry = JSON.parse(line);
      } catch {
        if (/ERROR/.test(line)) lastError += `${line}\n`;
      }
      if (entry.err && entry.err !== '<nil>') lastError = entry.err;
      if (entry.url?.startsWith('https://')) {
        opened = true;
        resolve(entry.url);
      }
    };
    createInterface({ input: child.stdout }).on('line', readLine);
    createInterface({ input: child.stderr }).on('line', readLine);

    const timer = setTimeout(
      () => reject(new Error(explainNgrokError(lastError || 'no answer after 30 seconds'))),
      START_TIMEOUT_MS,
    );
    timer.unref();
    child.once('error', (error) => reject(new Error(explainNgrokError(error.message))));
    child.once('close', () => {
      if (opened) fail('The ngrok tunnel closed. The public link no longer works.');
      else reject(new Error(explainNgrokError(lastError || 'it stopped without a message')));
    });
  });
}

function startServer(publicUrl) {
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(ROOT, 'server'),
    stdio: 'inherit',
    env: {
      ...process.env, // these win over server/.env
      NODE_ENV: 'production', // HTTPS-only cookies, short error messages, serves the website
      PORT: String(PORT),
      CLIENT_URL: publicUrl,
      SITE_URL: publicUrl,
      TRUST_PROXY: '1', // ngrok
      SEARCH_ENGINES: 'block', // a preview must not appear in Google
    },
  });
  children.push(child);
  child.once('exit', () => fail('The server stopped, so the public link no longer works.'));
}

async function waitForServer() {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline && !stopping) {
    try {
      const res = await fetch(`http://localhost:${PORT}/api/v1/health`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error('The server did not become ready. Is PostgreSQL running?');
}

async function main() {
  const ngrok = findNgrok();
  if (!ngrok) throw new Error('ngrok was not found. Install it from https://ngrok.com/download');
  if (await isPortBusy(PORT)) {
    throw new Error(`Port ${PORT} is busy. Is "npm run share" already running?`);
  }

  // Before the build, so a missing token shows at once
  console.log('Opening the ngrok tunnel...');
  const publicUrl = await openTunnel(ngrok);

  if (!process.argv.includes('--no-build')) {
    console.log('Building the website...');
    const build = spawnSync(process.execPath, ['--run', 'build'], {
      cwd: path.join(ROOT, 'client'),
      stdio: 'inherit',
    });
    if (build.status !== 0) throw new Error('The website build failed (see above).');
  }

  startServer(publicUrl);
  await waitForServer();
  if (stopping) return;
  console.log(
    `\n✅ Send this link to your client:\n\n   ${publicUrl}\n\n` +
      '   Works while this window stays open and this computer is awake. Ctrl+C stops sharing.\n',
  );
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

main().catch((error) => {
  if (!stopping) fail(error.message);
});
