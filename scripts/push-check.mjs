/**
 * Practical check for closed-app Web Push wiring.
 * Starts a mock Supabase REST endpoint, enables background reminders in Chrome,
 * verifies what was uploaded, then sends a real push to the service worker and
 * reads the notification it created.
 *
 * Run: node scripts/push-check.mjs
 * Needs a dev server on 5173 started with VITE_SUPABASE_URL=http://127.0.0.1:5439
 * Needs puppeteer-core and web-push installed with --no-save.
 */
import fs from 'node:fs';
import http from 'node:http';
import puppeteer from 'puppeteer-core';
import webpush from 'web-push';

const MOCK_PORT = 5439;
const APP_URL = 'http://localhost:5173/';
const ORIGIN = 'http://localhost:5173';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const env = Object.fromEntries(
  fs
    .readFileSync('.env.local', 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)])
);

webpush.setVapidDetails(
  env.VAPID_SUBJECT || 'mailto:test@example.com',
  env.VITE_VAPID_PUBLIC_KEY,
  env.VAPID_PRIVATE_KEY
);

const requests = [];

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => resolve(data));
  });
}

const server = http.createServer(async (req, res) => {
  const body = await readBody(req);
  const url = new URL(req.url, `http://localhost:${MOCK_PORT}`);
  requests.push({ method: req.method, path: url.pathname + url.search, body });
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.method === 'POST') {
    res.writeHead(201);
    res.end('[]');
    return;
  }
  res.writeHead(204);
  res.end();
});

await new Promise((resolve) => server.listen(MOCK_PORT, '127.0.0.1', resolve));

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

async function readSwNotifications(browser) {
  const target = browser
    .targets()
    .find((t) => t.type() === 'service_worker' && t.url().includes('localhost'));
  if (!target) return null;
  try {
    const worker = await target.worker();
    return await worker.evaluate(async () => {
      const list = await self.registration.getNotifications();
      return list.map((n) => n.title);
    });
  } catch {
    return null;
  }
}

async function openSettings(page) {
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(
      (b) => b.title === 'Lists, Notification Settings & Backup'
    );
    btn?.click();
  });
  await new Promise((r) => setTimeout(r, 400));
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('[role="tab"]')].find((b) =>
      b.textContent.includes('Lists, Alerts')
    );
    tab?.click();
  });
  await new Promise((r) => setTimeout(r, 400));
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
});

try {
  await browser.defaultBrowserContext().overridePermissions(ORIGIN, ['notifications']);
  let page = await browser.newPage();
  page.on('pageerror', (err) => console.log('[pageerror]', err.message));

  await page.goto(APP_URL, { waitUntil: 'networkidle2' });

  const startTime = await page.evaluate(() => {
    const d = new Date();
    d.setHours(d.getHours() + 2, 0, 0, 0);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const todayStr = await page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  await page.evaluate(
    ({ startTime: start, todayStr: today }) => {
      localStorage.setItem('apm_initialized_v1', '1');
      localStorage.setItem(
        'apm_tasks_v1',
        JSON.stringify([
          {
            id: 'task-push-test',
            title: 'Push Test Task',
            description: 'Background reminder check',
            listId: 'daily-routine',
            date: today,
            startTime: start,
            endTime: '',
            repeatRule: 'daily',
            reminderEnabled: true,
            reminderMinutesBefore: 5,
            status: 'pending',
            priority: 'medium',
            exceptions: {},
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ])
      );
      localStorage.removeItem('apm_push_enabled_v1');
      localStorage.removeItem('apm_push_device_key_v1');
    },
    { startTime, todayStr }
  );

  await page.reload({ waitUntil: 'networkidle2' });
  await openSettings(page);

  const cardText = await page.evaluate(() => document.body.innerText);
  check(
    'Background reminders card is visible',
    cardText.includes('Background Reminders (app closed)')
  );

  const enableClicked = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Enable Background Reminders')
    );
    if (!btn) return false;
    btn.click();
    return true;
  });
  check('Enable button is available', enableClicked);

  await new Promise((r) => setTimeout(r, 10000));

  const uiState = await page.evaluate(() => ({
    enabled: localStorage.getItem('apm_push_enabled_v1'),
    lastSync: localStorage.getItem('apm_push_last_sync_v1'),
    text: document.body.innerText,
  }));
  check('Push enabled flag saved', uiState.enabled === 'true');
  check('Schedule synced (timestamp saved)', Boolean(uiState.lastSync), uiState.lastSync || '');

  const devicePost = requests.find(
    (r) => r.method === 'POST' && r.path.startsWith('/rest/v1/apm_push_devices')
  );
  let deviceBody = null;
  try {
    deviceBody = JSON.parse(devicePost?.body || '[]');
  } catch {
    deviceBody = null;
  }
  const device = Array.isArray(deviceBody) ? deviceBody[0] : deviceBody;
  check('Push subscription uploaded', Boolean(device?.endpoint));
  check('Subscription carries p256dh + auth keys', Boolean(device?.p256dh && device?.auth));
  check('Device key sent to server', Boolean(device?.device_key && device.device_key.length > 16));

  const jobsPost = requests.find(
    (r) => r.method === 'POST' && r.path.startsWith('/rest/v1/apm_scheduled_pushes')
  );
  let jobs = [];
  try {
    jobs = JSON.parse(jobsPost?.body || '[]');
  } catch {
    jobs = [];
  }
  check('Upcoming reminder jobs uploaded', jobs.length >= 6, `${jobs.length} jobs`);
  const firstJob = jobs[0];
  check(
    'Job has a future UTC time',
    Boolean(firstJob?.fires_at && new Date(firstJob.fires_at).getTime() > Date.now())
  );
  check(
    'Job tag matches reminder key',
    /task-push-test__\d{4}-\d{2}-\d{2}__\d{2}:\d{2}/.test(firstJob?.tag || ''),
    firstJob?.tag || ''
  );
  check(
    'Job payload tells the app which occurrence to update',
    firstJob?.payload?.data?.seriesId === 'task-push-test' &&
      Boolean(firstJob?.payload?.data?.occurrenceDate)
  );
  check(
    'Old schedule cleared before upload',
    requests.some((r) => r.method === 'DELETE' && r.path.includes('/apm_scheduled_pushes'))
  );

  // Service worker push event (simulated by DevTools) still creates a notification.
  const cdp = await page.createCDPSession();
  const registrations = [];
  cdp.on('ServiceWorker.workerRegistrationUpdated', (event) => {
    registrations.push(...event.registrations);
  });
  await cdp.send('ServiceWorker.enable');
  await new Promise((r) => setTimeout(r, 800));
  const registration = registrations.find((reg) => reg.scopeURL.includes('localhost'));
  check('Service worker is registered', Boolean(registration));

  if (registration) {
    await cdp.send('ServiceWorker.deliverPushMessage', {
      origin: ORIGIN,
      registrationId: registration.registrationId,
      data: JSON.stringify({
        title: 'Simulated push',
        body: 'Background reminder check',
        tag: 'task-push-test__simulated',
        data: { seriesId: 'task-push-test', occurrenceDate: todayStr },
        actions: [{ action: 'done', title: 'Done' }],
      }),
    });
    await new Promise((r) => setTimeout(r, 1200));
  }
  const simulated = await readSwNotifications(browser);
  check(
    'Push event shows a notification',
    Array.isArray(simulated) && simulated.includes('Simulated push'),
    simulated ? simulated.join(' | ') : 'could not read'
  );

  // Real delivery: send through the push service with the VAPID private key
  // while the app page is closed.
  const subscription = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return sub ? sub.toJSON() : null;
  });
  check('Browser holds a push subscription', Boolean(subscription?.endpoint));

  const beforeTitles = await readSwNotifications(browser);
  let sendStatus = '';
  await page.close();
  if (subscription) {
    try {
      await webpush.sendNotification(
        subscription,
        JSON.stringify({
          title: 'Real push reminder',
          body: 'The app is closed and this arrived.',
          tag: 'task-push-test__real',
          data: { seriesId: 'task-push-test', occurrenceDate: todayStr },
          actions: [{ action: 'done', title: 'Done' }],
        }),
        { TTL: 1800, urgency: 'high' }
      );
      sendStatus = 'sent';
    } catch (err) {
      sendStatus = `${err.statusCode || ''} ${err.message}`.trim();
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  const afterTitles = await readSwNotifications(browser);
  check(
    'Server push reaches the closed app',
    sendStatus === 'sent' && Array.isArray(afterTitles) && afterTitles.includes('Real push reminder'),
    `${sendStatus}; before ${beforeTitles?.length ?? '?'} -> after ${afterTitles?.length ?? '?'}`
  );

  // Turning it off removes the subscription and server rows.
  page = await browser.newPage();
  await page.goto(APP_URL, { waitUntil: 'networkidle2' });
  await openSettings(page);
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Turn Off')
    );
    btn?.click();
  });
  await new Promise((r) => setTimeout(r, 3000));
  const offState = await page.evaluate(() => ({
    enabled: localStorage.getItem('apm_push_enabled_v1'),
    sub: null,
  }));
  const subAfter = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return Boolean(await reg?.pushManager.getSubscription());
  });
  check(
    'Turn Off clears server device and schedule rows',
    requests.some((r) => r.method === 'DELETE' && r.path.includes('/apm_push_devices')) &&
      requests.some((r) => r.method === 'DELETE' && r.path.includes('/apm_scheduled_pushes'))
  );
  check('Turn Off removes the browser subscription', subAfter === false);
  check('Turn Off saves the disabled flag', offState.enabled === 'false');
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
