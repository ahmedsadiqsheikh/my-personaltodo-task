/**
 * Practical UI check for the 8 reported bugs (items 1-8).
 * Runs real Chrome against the dev server on http://localhost:5173.
 * Run: node scripts/ui-check.mjs
 */
import puppeteer from 'puppeteer-core';

const APP_URL = 'http://localhost:5173/';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const results = [];
function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  -> ${detail}` : ''}`);
}

function pad(n) {
  return String(n).padStart(2, '0');
}
function timeStr(mins) {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const nowMins = now.getHours() * 60 + now.getMinutes();

function task(over) {
  const iso = new Date().toISOString();
  return {
    id: `seed-${Math.random().toString(36).slice(2, 8)}`,
    title: 'seed',
    description: '',
    listId: 'daily-routine',
    date: today,
    startTime: '',
    endTime: '',
    repeatRule: 'none',
    repeatWeekdays: [],
    repeatIntervalDays: 2,
    reminderEnabled: false,
    reminderMinutesBefore: 0,
    status: 'pending',
    priority: 'normal',
    exceptions: {},
    createdAt: iso,
    updatedAt: iso,
    ...over,
  };
}

const seedTasks = [
  // Reminder whose window already ended -> must NOT show (bug 2)
  task({
    id: 'seed-expired',
    title: 'Expired Reminder',
    startTime: '00:05',
    endTime: '00:35',
    reminderEnabled: true,
    reminderMinutesBefore: 0,
  }),
  // Reminder that is live now -> must show (bug 2)
  task({
    id: 'seed-live',
    title: 'Live Reminder',
    startTime: timeStr(nowMins - 5),
    endTime: timeStr(nowMins + 30),
    reminderEnabled: true,
    reminderMinutesBefore: 0,
  }),
  // No start time -> Snooze must stay hidden (bug 7)
  task({ id: 'seed-notime', title: 'No Time Task' }),
  // Recurring series that started in the past -> All Tasks Done (bug 1)
  task({
    id: 'seed-series',
    title: 'Recurring Done Test',
    date: '2026-12-01',
    startTime: '10:00',
    endTime: '11:00',
    repeatRule: 'daily',
  }),
  // Overnight task already saved by seed -> status check (bug 6)
  task({
    id: 'seed-overnight',
    title: 'Overnight Seed',
    startTime: '23:30',
    endTime: '00:30',
  }),
];

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--window-size=1280,900'],
  defaultViewport: { width: 1280, height: 900 },
});
const page = await browser.newPage();
page.on('pageerror', (err) => console.log('PAGE ERROR:', err.message));

async function clickText(text, selector = 'button, label, a') {
  const handle = await page.evaluateHandle(
    (label, sel) => {
      const els = [...document.querySelectorAll(sel)];
      return (
        els.find((el) => el.textContent.replace(/\s+/g, ' ').trim() === label) || null
      );
    },
    text,
    selector
  );
  const el = handle.asElement();
  if (!el) throw new Error(`Element not found: "${text}"`);
  await el.click();
  await new Promise((r) => setTimeout(r, 250));
}

async function clickTextStartsWith(prefix, selector = 'button, label, a') {
  const handle = await page.evaluateHandle(
    (label, sel) => {
      const els = [...document.querySelectorAll(sel)];
      return els.find((el) => el.textContent.replace(/\s+/g, ' ').trim().startsWith(label)) || null;
    },
    prefix,
    selector
  );
  const el = handle.asElement();
  if (!el) throw new Error(`Element not found (prefix): "${prefix}"`);
  await el.click();
  await new Promise((r) => setTimeout(r, 250));
}

async function setInput(selector, value) {
  await page.$eval(
    selector,
    (el, v) => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value'
      ).set;
      setter.call(el, v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    },
    value
  );
  await new Promise((r) => setTimeout(r, 80));
}

async function readTasks() {
  return page.evaluate(() => JSON.parse(localStorage.getItem('apm_tasks_v1') || '[]'));
}

async function textOf(selector) {
  return page.$eval(selector, (el) => el.textContent).catch(() => '');
}

// ---------- Seed data and first load ----------
await page.goto(APP_URL, { waitUntil: 'networkidle2' });
await page.evaluate((tasks) => {
  localStorage.setItem('apm_tasks_v1', JSON.stringify(tasks));
  localStorage.setItem('apm_initialized_v1', 'true');
  localStorage.removeItem('apm_dismissed_reminders_v1');
  localStorage.removeItem('apm_supplies_v1');
}, seedTasks);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 400));

// Bug 2a: expired reminder must not show
try {
  const banner = await textOf('.reminder-banner');
  record(
    '2a Reminder with finished window is hidden',
    !banner.includes('Expired Reminder'),
    banner ? banner.replace(/\s+/g, ' ').slice(0, 80) : 'no banner'
  );
} catch (err) {
  record('2a Reminder with finished window is hidden', false, err.message);
}

// Bug 2b: live reminder must show
try {
  const banner = await textOf('.reminder-banner');
  record('2b Live reminder still shows', banner.includes('Live Reminder'));
} catch (err) {
  record('2b Live reminder still shows', false, err.message);
}

// Bug 7a: no start time -> no Snooze button
try {
  const cardHasSnooze = await page.evaluate(() => {
    const card = [...document.querySelectorAll('article.task-card')].find((el) =>
      el.textContent.includes('No Time Task')
    );
    if (!card) return 'card-missing';
    return [...card.querySelectorAll('button')].some((b) =>
      b.textContent.includes('Snooze')
    );
  });
  record('7a No Snooze button on a task without start time', cardHasSnooze === false, String(cardHasSnooze));
} catch (err) {
  record('7a No Snooze button on a task without start time', false, err.message);
}

// Bug 2c: dismiss survives a reload
let dismissedOk = false;
try {
  await clickText('Dismiss');
  const barAfterDismiss = await page.evaluate(() => !!document.querySelector('.reminder-banner'));
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 600));
  const saved = await page.evaluate(
    () => localStorage.getItem('apm_dismissed_reminders_v1') || ''
  );
  const banner = await textOf('.reminder-banner');
  record(
    '2c Dismissed reminder stays hidden after reload',
    !banner.includes('Live Reminder'),
    `saved=${saved.slice(0, 90)}`
  );
  record('2d Dismiss removes the bar right away', barAfterDismiss === false);
  dismissedOk = true;
} catch (err) {
  record('2c Dismissed reminder stays hidden after reload', false, err.message);
}

// Bug 7b: snooze on a timed task moves the time, does not invent one
try {
  const before = (await readTasks()).find((t) => t.id === 'seed-notime').startTime;
  const changed = await page.evaluate(() => {
    const card = [...document.querySelectorAll('article.task-card')].find((el) =>
      el.textContent.includes('Live Reminder')
    );
    const snooze = [...card.querySelectorAll('button')].find((b) =>
      b.textContent.trim() === 'Snooze'
    );
    if (!snooze) return 'no-snooze-button';
    snooze.click();
    return 'opened';
  });
  await new Promise((r) => setTimeout(r, 200));
  await page.evaluate(() => {
    const card = [...document.querySelectorAll('article.task-card')].find((el) =>
      el.textContent.includes('Live Reminder')
    );
    const btn = [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === '+10m');
    btn.click();
  });
  await new Promise((r) => setTimeout(r, 300));
  const after = (await readTasks()).find((t) => t.id === 'seed-live');
  const expected = timeStr(nowMins - 5 + 10);
  const noTimeAfter = (await readTasks()).find((t) => t.id === 'seed-notime').startTime;
  record(
    '7b Snooze shifts a timed task by 10 minutes',
    after.startTime === expected,
    `${after.startTime} (expected ${expected}), menu=${changed}`
  );
  record(
    '7c Snooze leaves a no-time task without a time',
    noTimeAfter === before,
    `startTime="${noTimeAfter}" before="${before}"`
  );
} catch (err) {
  record('7b Snooze shifts a timed task by 10 minutes', false, err.message);
}

// Bug 1: Done on a recurring series applies to today's occurrence
try {
  await clickText('Calendar');
  await clickText('All Tasks & Series (5)', 'button');
  const clicked = await page.evaluate(() => {
    const card = [...document.querySelectorAll('article.task-card')].find((el) =>
      el.textContent.includes('Recurring Done Test')
    );
    if (!card) return 'card-missing';
    const btn = [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Done');
    if (!btn) return 'done-missing';
    btn.click();
    return 'clicked';
  });
  await new Promise((r) => setTimeout(r, 400));
  const series = (await readTasks()).find((t) => t.id === 'seed-series');
  const todayStatus = series.exceptions?.[today]?.status;
  const startDayStatus = series.exceptions?.['2026-12-01']?.status;
  record(
    "1a Done on series writes today's occurrence",
    todayStatus === 'done' && !startDayStatus,
    `today=${todayStatus} start=${startDayStatus} click=${clicked}`
  );

  await clickTextStartsWith('Today');
  const todayCard = await page.evaluate(() => {
    const card = [...document.querySelectorAll('article.task-card')].find((el) =>
      el.textContent.includes('Recurring Done Test')
    );
    return card ? card.textContent.replace(/\s+/g, ' ').trim() : 'missing';
  });
  record(
    '1b Today view shows the series as Done',
    todayCard.includes('✓ Done') && todayCard.includes('Done'),
    todayCard.slice(0, 90)
  );

  await clickText('Calendar');
  await clickText('All Tasks & Series (5)', 'button');
  const badge = await page.evaluate(() => {
    const card = [...document.querySelectorAll('article.task-card')].find((el) =>
      el.textContent.includes('Recurring Done Test')
    );
    return card ? card.textContent.replace(/\s+/g, ' ').trim() : 'missing';
  });
  record(
    '1c All Tasks card is not stuck on Overdue',
    !badge.includes('Overdue'),
    badge.slice(0, 110)
  );
} catch (err) {
  record('1 All Tasks recurring Done', false, err.message);
}

// Bug 6: overnight task saves, long task is rejected
try {
  await clickText('+ New Task');
  await setInput('#task-title', 'Overnight UI Test');
  await setInput('#task-start', '23:30');
  await setInput('#task-end', '00:30');
  await clickText('Add Task');
  await new Promise((r) => setTimeout(r, 400));
  const saved = (await readTasks()).find((t) => t.title === 'Overnight UI Test');
  record(
    '6a Overnight task (23:30-00:30) saves',
    Boolean(saved && saved.startTime === '23:30' && saved.endTime === '00:30'),
    saved ? `${saved.startTime}-${saved.endTime}` : 'not saved'
  );

  await clickText('+ New Task');
  await setInput('#task-title', 'Too Long Task');
  await setInput('#task-start', '10:00');
  await setInput('#task-end', '23:30');
  await clickText('Add Task');
  await new Promise((r) => setTimeout(r, 300));
  const errorText = await textOf('.form-error');
  const modalOpen = await page.evaluate(() => !!document.querySelector('.modal-panel'));
  record(
    '6b 13.5 hour task is rejected',
    errorText.includes('12 hours') && modalOpen,
    errorText.slice(0, 60)
  );
  await clickText('Cancel');
} catch (err) {
  record('6 Overnight task save', false, err.message);
}

// Bug 3: exception date override wins
try {
  const check = await page.evaluate(async (occDate) => {
    const mod = await import('/src/utils/recurrence.js');
    const template = {
      id: 'ovr',
      title: 'Override',
      date: '2026-12-01',
      repeatRule: 'daily',
      repeatWeekdays: [],
      repeatIntervalDays: 2,
      startTime: '09:00',
      status: 'pending',
      exceptions: { [occDate]: { date: '2026-12-20' } },
    };
    const occ = mod.expandTasksForDate([template], occDate)[0];
    return occ ? occ.date : 'no-occurrence';
  }, today);
  record(
    '3 Exception date overrides the series date',
    check === '2026-12-20',
    `result=${check}`
  );
} catch (err) {
  record('3 Exception date overrides the series date', false, err.message);
}

// Bug 8 / demo data: load then remove demo data
try {
  await clickText('Study');
  await clickText('Supplies');
  await clickText('Load Demo Example');
  await new Promise((r) => setTimeout(r, 300));
  const demoLoaded = (await textOf('body')).includes('Demo: Chapter 1 — Quadratic Equations');
  await clickText('Progress');
  await clickText('Lists, Alerts & Backup');
  await clickText('Remove Demo Data');
  await new Promise((r) => setTimeout(r, 400));
  const after = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('apm_supplies_v1') || '[]')
  );
  const demoLeft = JSON.stringify(after).includes('"isDemo":true');
  record(
    '8a Demo data loads into Supplies',
    demoLoaded
  );
  record(
    '8b Remove Demo Data leaves no demo chapter/topic',
    !demoLeft,
    `demoFlagLeft=${demoLeft}`
  );
} catch (err) {
  record('8 Demo data cleanup', false, err.message);
}

// Bug 5: manifest and PNG icons
try {
  const manifest = await page.evaluate(async () => {
    const res = await fetch('/manifest.webmanifest');
    return res.json();
  });
  const pngs = manifest.icons.filter((i) => i.type === 'image/png').map((i) => i.sizes);
  const png = await page.evaluate(async () => {
    const res = await fetch('/icon-192.png');
    const buf = new Uint8Array(await res.arrayBuffer());
    return { status: res.status, type: res.headers.get('content-type'), size: buf.length };
  });
  record(
    '5 Manifest has 192 and 512 PNG icons',
    pngs.includes('192x192') && pngs.includes('512x512'),
    pngs.join(', ')
  );
  record(
    '5b PNG icon is served',
    png.status === 200 && png.type.includes('png'),
    `${png.status} ${png.type} ${png.size}b`
  );
} catch (err) {
  record('5 Manifest and icons', false, err.message);
}

// Bug 4: offline reload must still render the app
try {
  await page.reload({ waitUntil: 'networkidle2' }); // ensure the SW controls the page
  await new Promise((r) => setTimeout(r, 800));
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  const client = await page.target().createCDPSession();
  await client.send('Network.enable');
  await client.send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await new Promise((r) => setTimeout(r, 1200));
  const rendered = await page.evaluate(() => {
    const title = document.querySelector('.brand-title-row h1');
    return {
      title: title ? title.textContent.trim() : '',
      cards: document.querySelectorAll('article.task-card').length,
      bodyText: document.body.innerText.slice(0, 60),
    };
  });
  record(
    '4a Service worker controls the page',
    controlled,
    `controller=${controlled}`
  );
  record(
    '4b App still renders while offline',
    rendered.title.includes('Productivity') && rendered.cards > 0,
    `title="${rendered.title}" cards=${rendered.cards}`
  );
  await client.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
} catch (err) {
  record('4 Offline reload', false, err.message);
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('Failed checks:');
  for (const f of failed) console.log(` - ${f.name}: ${f.detail}`);
}
process.exit(failed.length ? 1 : 0);
