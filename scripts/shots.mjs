// Screenshots of every view and state, plus a layout, target-size and contrast audit.
// Run with: npm run shots   (starts its own dev server)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const OUT = process.argv[2] ?? 'screenshots';
const SIZES = { mobile: { width: 375, height: 812 }, desktop: { width: 1280, height: 800 } };
const VIEWS = ['today', 'thoughts', 'threads', 'wishes', 'all'];

mkdirSync(OUT, { recursive: true });
const server = await createServer({ logLevel: 'error', server: { port: 5199 } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const problems = new Set();

/** Runs in the page: finds overflow, small targets and low-contrast text. */
function audit() {
  const found = [];
  if (document.documentElement.scrollWidth > window.innerWidth) found.push(`horizontal scroll: ${document.documentElement.scrollWidth}px`);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && !el.closest('.sr-only, details:not([open]) > :not(summary), .skip');
  };
  const scope = document.querySelector('dialog[open]') ?? document.body;
  for (const el of scope.querySelectorAll('button, a[href], input, select, summary, [role=option]')) {
    if (!visible(el) || el.type === 'radio') continue;
    const r = el.getBoundingClientRect();
    if (r.height < 43.5 || r.width < 43.5) found.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${el.className || el.tagName} "${el.textContent.trim().slice(0, 20)}"`);
  }

  const parse = (c) => {
    const n = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    const k = c.startsWith('color(') ? 255 : 1;
    return { rgb: n.slice(0, 3).map((v) => v * k), a: n[3] ?? 1 };
  };
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const background = (el) => {
    for (; el; el = el.parentElement) {
      const c = parse(getComputedStyle(el).backgroundColor);
      if (c.a > 0.5) return c.rgb;
    }
    return parse(getComputedStyle(document.documentElement).backgroundColor).rgb;
  };
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (!walker.currentNode.textContent.trim() || !visible(el) || el.closest('option, button:disabled')) continue;
    const s = getComputedStyle(el);
    const [hi, lo] = [lum(parse(s.color).rgb), lum(background(el))].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && s.fontWeight >= 700);
    if (ratio < (large ? 3 : 4.5)) found.push(`contrast ${ratio.toFixed(2)}: "${walker.currentNode.textContent.trim().slice(0, 30)}"`);
  }
  return found;
}

async function open(size, scheme, hash = 'today', init) {
  const context = await browser.newContext({
    viewport: SIZES[size],
    colorScheme: scheme,
    hasTouch: size === 'mobile',
    isMobile: size === 'mobile',
    acceptDownloads: true,
  });
  if (init !== undefined) {
    await context.addInitScript((value) => {
      if (!sessionStorage.getItem('seeded')) localStorage.setItem('lists.data', value);
      sessionStorage.setItem('seeded', '1');
    }, init);
  }
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && problems.add(`console (${size} ${scheme}): ${m.text()}`));
  page.on('pageerror', (e) => problems.add(`page error (${size} ${scheme}): ${e.message}`));
  await page.goto(`${base}#${hash}`);
  await page.waitForSelector('.capture-input');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  return page;
}

async function shot(page, name, { full = true } = {}) {
  await page.waitForTimeout(320);
  for (const p of await page.evaluate(audit)) problems.add(`${name}: ${p}`);
  // Grow the viewport rather than use fullPage, so the fixed tab bar sits at the bottom.
  const size = page.viewportSize();
  if (full) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
  }
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.setViewportSize(size);
}

const view = async (page, name) => {
  await page.locator(`.nav a[href="#${name}"]`).click();
  await page.waitForTimeout(250);
};

for (const size of Object.keys(SIZES)) {
  for (const scheme of ['light', 'dark']) {
    const page = await open(size, scheme);
    for (const name of VIEWS) {
      await view(page, name);
      await shot(page, `${name}-${size}-${scheme}`);
    }

    // The states people actually meet.
    await view(page, 'thoughts');
    await page.locator('.row', { hasText: 'slow Sunday' }).getByRole('button', { name: 'Reply' }).click();
    await shot(page, `state-reply-${size}-${scheme}`, { full: false });
    await page.keyboard.press('Escape');

    await view(page, 'today');
    await page.locator('.row', { hasText: 'Reply to Meera' }).getByRole('button', { name: /^More for/ }).click();
    await shot(page, `state-menu-${size}-${scheme}`, { full: false });
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.waitForSelector('.toast');
    await shot(page, `state-undo-${size}-${scheme}`, { full: false });
    await page.locator('.row', { hasText: 'balcony' }).locator('.row-text').click();
    await shot(page, `state-edit-${size}-${scheme}`, { full: false });
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Open commands' }).click();
    await shot(page, `state-palette-${size}-${scheme}`, { full: false });
    await page.keyboard.type('late');
    await shot(page, `state-palette-search-${size}-${scheme}`, { full: false });
    await page.keyboard.press('Escape');
    await page.context().close();

    const empty = await open(size, scheme, 'today', JSON.stringify({ version: 2, items: [] }));
    for (const name of VIEWS) {
      await view(empty, name);
      await shot(empty, `empty-${name}-${size}-${scheme}`);
    }
    await empty.context().close();
  }
}

// Long words, deep chains and many tags must not break a narrow screen.
const long = 'Supercalifragilisticexpialidocious'.repeat(3);
const deep = Array.from({ length: 9 }, (_, i) => ({
  id: `d${i}`, kind: 'thought', text: i === 3 ? long : `Step ${i}: and that leads somewhere further along the same line`,
  tags: i === 1 ? ['a-very-long-tag-name-that-goes-on-and-on', 'two', 'three'] : [], createdAt: i,
  ...(i && { parentId: `d${i - 1}`, relation: ['because', 'so', 'but'][i % 3] }),
}));
const stress = await open('mobile', 'light', 'threads', JSON.stringify({ version: 2, items: deep }));
await shot(stress, 'stress-threads-mobile-light');
await view(stress, 'all');
await shot(stress, 'stress-all-mobile-light');
await stress.context().close();

await browser.close();
await server.close();
console.log(problems.size ? [...problems].join('\n') : 'No console errors, overflow, small targets or low contrast.');
console.log(`${problems.size} problem(s). Screenshots in ${OUT}/`);
