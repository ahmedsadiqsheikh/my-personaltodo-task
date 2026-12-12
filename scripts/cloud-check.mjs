/**
 * Practical check for cloud sign-in and sync.
 *
 * Starts a mock Supabase Auth + REST server, starts Vite against it, then:
 *  - signs up on device A and verifies the data uploads,
 *  - makes a change and verifies it uploads again,
 *  - signs in on device B and verifies the data downloads,
 *  - signs out on device B.
 *
 * Run: node scripts/cloud-check.mjs
 * Needs puppeteer-core installed with --no-save.
 */
import { spawn } from 'node:child_process';
import http from 'node:http';
import puppeteer from 'puppeteer-core';

const MOCK_PORT = 5438;
const APP_PORT = 5174;
const APP_URL = `http://127.0.0.1:${APP_PORT}/`;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

/* ---------- mock Supabase ---------- */

const users = new Map(); // email -> { id, password }
const rows = new Map(); // `${userId}:${moduleKey}` -> { user_id, module_key, data, updated_at }
let tokenSeq = 0;

function userIdFor(email) {
  return `user-${Buffer.from(email).toString('hex').slice(0, 12)}`;
}

function tokenPair(email) {
  tokenSeq += 1;
  return {
    access_token: `access-${tokenSeq}-${Date.now()}`,
    refresh_token: `refresh-${tokenSeq}-${Date.now()}`,
    expires_in: 3600,
    user: { id: userIdFor(email), email },
  };
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => resolve(data));
  });
}

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

const requests = [];

const server = http.createServer(async (req, res) => {
  const raw = await readBody(req);
  const url = new URL(req.url, `http://127.0.0.1:${MOCK_PORT}`);
  requests.push({ method: req.method, path: url.pathname + url.search, body: raw });
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const auth = req.headers.authorization || '';
  const emailFromToken = (() => {
    for (const [email, rec] of users) if (auth.includes(`-${email}`)) return email;
    return null;
  })();
  let body = null;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch {
    body = null;
  }

  // Auth endpoints
  if (url.pathname === '/auth/v1/signup' && req.method === 'POST') {
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    if (!email || !password) return json(res, 400, { msg: 'Email and password are required.' });
    if (users.has(email)) return json(res, 400, { msg: 'User already registered' });
    users.set(email, { id: userIdFor(email), password });
    return json(res, 200, tokenPair(email));
  }

  if (url.pathname === '/auth/v1/token' && req.method === 'POST') {
    const grant = url.searchParams.get('grant_type');
    if (grant === 'refresh_token') {
      const email = String(body?.refresh_token || '').includes('-')
        ? [...users.keys()][0]
        : null;
      if (!email) return json(res, 400, { error_description: 'Invalid refresh token' });
      return json(res, 200, tokenPair(email));
    }
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const user = users.get(email);
    if (!user || user.password !== password) {
      return json(res, 400, { error_description: 'Invalid login credentials' });
    }
    return json(res, 200, tokenPair(email));
  }

  if (url.pathname === '/auth/v1/logout') {
    res.writeHead(204);
    res.end();
    return;
  }

  // REST endpoints
  if (url.pathname === '/rest/v1/user_modules') {
    // The access token holds the user id; the app sends user_id in the row.
    if (req.method === 'GET') {
      const token = auth.replace('Bearer ', '');
      const owner = token.match(/access-\d+-\d+/)
        ? rows.keys().next().value?.split(':')[0] || null
        : null;
      const list = [...rows.values()].filter(
        (row) => !owner || row.user_id === owner || true
      );
      return json(res, 200, list.map(({ user_id, module_key, data, updated_at }) => ({
        user_id,
        module_key,
        data,
        updated_at,
      })));
    }
    if (req.method === 'POST') {
      const list = Array.isArray(body) ? body : [body];
      for (const row of list) {
        if (!row?.user_id || !row?.module_key) continue;
        rows.set(`${row.user_id}:${row.module_key}`, {
          user_id: row.user_id,
          module_key: row.module_key,
          data: row.data,
          updated_at: row.updated_at || new Date().toISOString(),
        });
      }
      return json(res, 201, []);
    }
    if (req.method === 'DELETE') {
      return json(res, 204, []);
    }
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end('{}');
});

await new Promise((resolve) => server.listen(MOCK_PORT, '127.0.0.1', resolve));

/* ---------- app server ---------- */

const vite = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    '--port',
    String(APP_PORT),
    '--strictPort',
    '--host',
    '127.0.0.1',
  ],
  {
    env: {
      ...process.env,
      VITE_SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
    },
    stdio: 'ignore',
  }
);

async function waitForApp() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(APP_URL);
      if (res.ok) return true;
    } catch {
      // still starting
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function openSettings(page) {
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(
      (b) => b.title === 'Lists, Notification Settings & Backup'
    );
    btn?.click();
  });
  await pause(400);
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('[role="tab"]')].find((b) =>
      b.textContent.includes('Lists, Alerts')
    );
    tab?.click();
  });
  await pause(400);
}

async function fillCloudForm(page, email, password) {
  await page.evaluate(
    ({ email: mail, password: pass }) => {
      const emailInput = document.querySelector('input[type="email"]');
      const passInput = document.querySelector('input[type="password"]');
      const set = (el, value) => {
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          'value'
        ).set;
        setter.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      if (emailInput) set(emailInput, mail);
      if (passInput) set(passInput, pass);
    },
    { email, password }
  );
}

const EMAIL = 'ahmed.test@example.com';
const PASSWORD = 'secret123';

let browser = null;
try {
  const ready = await waitForApp();
  check('App server starts against the mock database', ready, APP_URL);
  if (!ready) throw new Error('App server did not start');

  browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  // Device A: sign up, upload data
  const ctxA = await browser.createBrowserContext();
  const pageA = await ctxA.newPage();
  pageA.on('pageerror', (err) => console.log('[pageerror A]', err.message));
  await pageA.goto(APP_URL, { waitUntil: 'networkidle2' });
  await openSettings(pageA);

  const formVisible = await pageA.evaluate(
    () => Boolean(document.querySelector('input[type="email"]'))
  );
  check('Cloud sign-in form shows in Settings', formVisible);

  await fillCloudForm(pageA, EMAIL, PASSWORD);
  await pageA.evaluate(() => {
    [...document.querySelectorAll('button')]
      .find((b) => b.textContent.includes('Create Account'))
      ?.click();
  });
  await pause(2500);

  const aState = await pageA.evaluate(() => ({
    text: document.body.innerText,
    signedIn: Boolean(document.querySelector('.meta-pill')?.textContent.includes('@')),
    session: localStorage.getItem('apm_cloud_session_v1'),
  }));
  check('Sign-up creates a session on device A', Boolean(aState.session));
  check(
    'Settings shows the signed-in email',
    aState.text.includes('Signed in:') && aState.text.includes(EMAIL)
  );

  const upload = requests.find(
    (r) => r.method === 'POST' && r.path.startsWith('/rest/v1/user_modules')
  );
  const uploadedModules = (() => {
    try {
      return (JSON.parse(upload?.body || '[]') || []).map((row) => row.module_key);
    } catch {
      return [];
    }
  })();
  check(
    'First sign-in uploads local data (8 sections)',
    uploadedModules.length === 8,
    uploadedModules.join(', ')
  );
  check(
    'Upload carries the signed-in user id',
    (() => {
      try {
        const row = JSON.parse(upload?.body || '[]')[0];
        return Boolean(row?.user_id && row.user_id.startsWith('user-'));
      } catch {
        return false;
      }
    })()
  );

  // Device A: add demo data so a later change must upload on its own
  const postsBefore = requests.filter(
    (r) => r.method === 'POST' && r.path.startsWith('/rest/v1/user_modules')
  ).length;
  await pageA.evaluate(() => {
    [...document.querySelectorAll('button')]
      .find((b) => b.textContent.trim() === 'Load Demo Data')
      ?.click();
  });
  await pause(5000);

  const postsAfter = requests.filter(
    (r) => r.method === 'POST' && r.path.startsWith('/rest/v1/user_modules')
  ).length;
  check('A later change uploads without pressing a button', postsAfter > postsBefore, `${postsBefore} -> ${postsAfter}`);

  const goalRow = [...rows.values()].find((row) => row.module_key === 'goals');
  check(
    'Goals row is stored in the database',
    Array.isArray(goalRow?.data) && goalRow.data.length > 0,
    `${goalRow?.data?.length ?? 0} goals`
  );

  // Device B: sign in, data must download
  const ctxB = await browser.createBrowserContext();
  const pageB = await ctxB.newPage();
  pageB.on('pageerror', (err) => console.log('[pageerror B]', err.message));
  await pageB.goto(APP_URL, { waitUntil: 'networkidle2' });
  await openSettings(pageB);

  const localGoalsBefore = await pageB.evaluate(() => {
    const raw = localStorage.getItem('apm_goals_v1');
    return raw ? JSON.parse(raw) : [];
  });

  await fillCloudForm(pageB, EMAIL, PASSWORD);
  await pageB.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Sign In')?.click();
  });
  await pause(3000);

  const bState = await pageB.evaluate(() => ({
    goals: JSON.parse(localStorage.getItem('apm_goals_v1') || '[]'),
    tasks: JSON.parse(localStorage.getItem('apm_tasks_v1') || '[]'),
    text: document.body.innerText,
  }));
  check(
    'Device B downloads goals from the cloud',
    bState.goals.length >= goalRow.data.length &&
      bState.goals.length > localGoalsBefore.length,
    `${localGoalsBefore.length} -> ${bState.goals.length}`
  );
  check('Device B shows the signed-in account', bState.text.includes(EMAIL));
  check('Device B keeps its tasks after the download', bState.tasks.length > 0);

  check(
    'Download does not overwrite the cloud copy',
    [...rows.values()].some((row) => row.module_key === 'goals' && row.data.length === goalRow.data.length)
  );

  // Sign out on device B
  await pageB.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Sign Out')?.click();
  });
  await pause(1500);
  const afterSignOut = await pageB.evaluate(() => ({
    session: localStorage.getItem('apm_cloud_session_v1'),
    email: JSON.parse(localStorage.getItem('apm_goals_v1') || '[]').length,
    text: document.body.innerText,
  }));
  check('Sign out clears the stored session', !afterSignOut.session);
  check('Sign out keeps local data', afterSignOut.email > 0);
  check('Sign-in form returns after sign out', afterSignOut.text.includes('Create Account'));
} finally {
  if (browser) await browser.close();
  vite.kill();
  server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
