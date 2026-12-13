/**
 * Responsive check: opens the dev app in Chrome at phone and tablet sizes,
 * records layout problems and saves screenshots.
 * Run: node scripts/responsive-check.mjs
 * Needs the dev server on http://127.0.0.1:5173
 */
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const APP_URL = process.env.APP_URL || 'http://127.0.0.1:5173/';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = 'tmp-shots';

const SIZES = [
  { name: 'redmi-360x800', width: 360, height: 800, dpr: 2, mobile: true },
  { name: 'small-320x640', width: 320, height: 640, dpr: 2, mobile: true },
  { name: 'tablet-768x1024', width: 768, height: 1024, dpr: 1, mobile: false },
  { name: 'desktop-1280x800', width: 1280, height: 800, dpr: 1, mobile: false },
];

const VIEWS = ['today', 'calendar', 'study', 'progress'];

fs.mkdirSync(SHOTS, { recursive: true });

const issues = [];
function note(size, view, text) {
  issues.push(`${size} ${view}: ${text}`);
  console.log('ISSUE  ', size, view, '->', text);
}

const audit = () => {
  const vw = window.innerWidth;
  const problems = [];
  if (document.documentElement.scrollWidth > vw + 1) {
    problems.push(`page scrolls sideways (${document.documentElement.scrollWidth}px > ${vw}px)`);
  }
  const describe = (el) => {
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}`;
  };
  // Elements inside a horizontally scrolling box are allowed to be wider than the screen.
  const inScroller = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll') return true;
    }
    return false;
  };
  for (const el of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    if ((rect.right > vw + 1 || rect.left < -1) && !inScroller(el)) {
      problems.push(`outside viewport: ${describe(el)} [${Math.round(rect.left)}..${Math.round(rect.right)}]`);
    }
  }
  const touch = window.matchMedia('(max-width: 768px)').matches;
  for (const el of touch
    ? document.body.querySelectorAll('button, a, input:not([type="checkbox"]):not([type="radio"]), select')
    : []) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    if (rect.height < 32 || rect.width < 24) {
      problems.push(`tiny tap target: ${describe(el)} ${Math.round(rect.width)}x${Math.round(rect.height)}`);
    }
  }
  for (const el of document.body.querySelectorAll('p, span, small, label, td, th, li')) {
    if (!el.textContent.trim()) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size && size < 10) problems.push(`font too small (${size}px): ${describe(el)} "${el.textContent.trim().slice(0, 25)}"`);
  }
  return problems.slice(0, 8);
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-first-run', '--no-default-browser-check'],
});

try {
  for (const size of SIZES) {
    const page = await browser.newPage();
    await page.setViewport({
      width: size.width,
      height: size.height,
      deviceScaleFactor: size.dpr,
      isMobile: size.mobile,
      hasTouch: size.mobile,
    });
    await page.goto(APP_URL, { waitUntil: 'networkidle2', timeout: 40000 });
    await new Promise((r) => setTimeout(r, 800));

    for (const view of VIEWS) {
      const ok = await page.evaluate((id) => {
        const btn = [...document.querySelectorAll('button')].find((b) =>
          (b.className || '').includes('nav-tab') || (b.className || '').includes('mobile-nav-btn')
            ? b.textContent.trim().toLowerCase().startsWith(id)
            : false
        );
        if (!btn) return false;
        btn.click();
        return true;
      }, view);
      if (!ok) { note(size.name, view, 'nav button not found'); continue; }
      await new Promise((r) => setTimeout(r, 500));
      for (const p of await page.evaluate(audit)) note(size.name, view, p);
      await page.screenshot({ path: `${SHOTS}/${size.name}-${view}.png`, fullPage: false });
    }

    // settings modal
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('header button')].find((b) => b.textContent.includes('Lists'));
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 600));
    for (const p of await page.evaluate(audit)) note(size.name, 'settings', p);
    await page.screenshot({ path: `${SHOTS}/${size.name}-settings.png` });

    // new task modal
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 300));
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('header button')].find((b) => b.textContent.includes('New Task'));
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 600));
    for (const p of await page.evaluate(audit)) note(size.name, 'new-task', p);
    await page.screenshot({ path: `${SHOTS}/${size.name}-new-task.png` });

    await page.close();
  }
} finally {
  await browser.close();
}

console.log(`\n${issues.length} layout issue(s). Screenshots in ${SHOTS}/`);
