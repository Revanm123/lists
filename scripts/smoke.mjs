// Drives the real app through the things a person does, and fails loudly if one breaks.
// Run with: npm run smoke
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ logLevel: 'error', server: { port: 5198 } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light', acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));

let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 6).join('\n     ')}`);
  }
}

const capture = page.getByRole('textbox', { name: 'Quick capture' });
const row = (text) => page.locator('.row', { hasText: text }).first();
const texts = (scope) => scope.locator('.row-text').allInnerTexts();
const group = (title) => page.locator('.group', { has: page.getByRole('heading', { name: title }) });
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('lists.data')).items);
const add = async (text) => {
  await capture.fill(text);
  await capture.press('Enter');
};
const go = async (name) => {
  await page.locator(`.nav a[href="#${name}"]`).click();
  await page.waitForTimeout(250);
};

await check('capture is focused and usable within 2s of navigation', async () => {
  const start = Date.now();
  await page.goto(base);
  await page.waitForFunction(() => document.activeElement?.classList.contains('capture-input'));
  await page.keyboard.type('First thing');
  await page.keyboard.press('Enter');
  await row('First thing').waitFor();
  const ms = Date.now() - start;
  console.log(`     navigation to captured item: ${ms}ms (dev server, headless)`);
  assert.ok(ms < 2000, `${ms}ms`);
});

await check('prefixes choose the kind and #words become tags', async () => {
  await add('! Call the landlord #home');
  await add('~ Why do I put off calls');
  await page.locator('.toast', { hasText: 'Added to Thoughts' }).waitFor();
  await add('* Swim in a bioluminescent bay');
  const kinds = Object.fromEntries((await stored()).map((i) => [i.text, [i.kind, i.tags]]));
  assert.deepEqual(kinds['Call the landlord'], ['task', ['home']]);
  assert.equal(kinds['Why do I put off calls'][0], 'thought');
  assert.equal(kinds['Swim in a bioluminescent bay'][0], 'wish');
});

await check('empty capture adds nothing', async () => {
  const before = (await stored()).length;
  for (const raw of ['   ', '!', '~ ']) await add(raw);
  assert.equal((await stored()).length, before);
  await capture.fill('');
});

await check('a because reply turns a thought into a thread', async () => {
  await go('thoughts');
  await row('Why do I put off calls').getByRole('button', { name: 'Reply', exact: true }).click();
  await page.getByRole('textbox', { name: 'Reply: because' }).fill('I never know how to start');
  await page.keyboard.press('Enter');
  await go('threads');
  const thread = page.getByRole('list', { name: 'Thread: Why do I put off calls' });
  await thread.getByText('I never know how to start').waitFor();
  assert.equal(await thread.locator('.joint').first().innerText(), 'because');
});

await check('an existing thought can be linked, and a loop is never offered', async () => {
  await row('I never know how to start').getByRole('button', { name: 'Reply', exact: true }).click();
  const select = page.getByRole('combobox', { name: 'Or link a thought you already have' });
  const options = await select.locator('option').allInnerTexts();
  assert.ok(!options.includes('Why do I put off calls'), 'ancestor was offered');
  await select.selectOption({ label: 'What would a slow Sunday look like' });
  await page.locator('.toast', { hasText: 'Linked into the thread' }).waitFor();
});

await check('promote makes a task that links back, once', async () => {
  await row('I never know how to start').getByRole('button', { name: 'Make a task' }).click();
  await page.locator('.toast', { hasText: 'task, too' }).getByRole('button', { name: 'View' }).click();
  const task = group('Anytime').locator('.row', { hasText: 'I never know how to start' });
  await task.getByRole('button', { name: /from a thought/ }).click();
  await page.waitForURL(/#threads/);
  await row('I never know how to start').getByRole('button', { name: 'View task' }).waitFor();
  assert.equal((await stored()).filter((i) => i.fromThoughtId && i.text === 'I never know how to start').length, 1);
});

await check('completing animates in place, then moves to Done', async () => {
  await go('today');
  const task = row('Call the landlord');
  await task.getByRole('checkbox').click();
  assert.match(await task.getAttribute('class'), /just-done/);
  await page.locator('details.done summary').waitFor();
  await page.waitForTimeout(1000);
  await page.locator('details.done summary').click();
  assert.equal(await page.locator('details.done .row', { hasText: 'Call the landlord' }).count(), 1);
});

await check('delete is undone from the toast, in the same place', async () => {
  const before = await texts(group('Anytime'));
  await row('First thing').getByRole('button', { name: /^More for/ }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.waitForTimeout(300);
  assert.ok(!(await texts(group('Anytime'))).includes('First thing'));
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.waitForTimeout(100);
  assert.deepEqual(await texts(group('Anytime')), before);
});

await check('keyboard reorder with Alt+arrows keeps focus', async () => {
  const before = await texts(group('Anytime'));
  await row(before[0]).locator('.row-text').focus();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(100);
  assert.deepEqual((await texts(group('Anytime'))).slice(0, 2), [before[1], before[0]]);
  await page.keyboard.press('Alt+ArrowUp');
  await page.waitForTimeout(100);
  assert.deepEqual(await texts(group('Anytime')), before);
});

await check('drag and drop reorders', async () => {
  const before = await texts(group('Anytime'));
  await row(before[0]).dragTo(row(before[1]), { targetPosition: { x: 200, y: 50 } });
  await page.waitForTimeout(100);
  assert.deepEqual((await texts(group('Anytime'))).slice(0, 2), [before[1], before[0]]);
});

await check('inline edit saves with Enter and cancels with Escape', async () => {
  await row('First thing').locator('.row-text').click();
  await page.getByRole('textbox', { name: 'Text' }).fill('Renamed thing');
  await page.keyboard.press('Enter');
  await row('Renamed thing').locator('.row-text').click();
  await page.getByRole('textbox', { name: 'Text' }).fill('Should not stick');
  await page.keyboard.press('Escape');
  assert.equal(await row('Renamed thing').count(), 1);
});

await check('command palette adds, searches and switches view by keyboard', async () => {
  await page.keyboard.press('Control+k');
  await page.keyboard.type('go to wishes');
  await page.keyboard.press('Enter');
  await page.waitForURL(/#wishes/);
  await page.keyboard.press('Control+k');
  await page.keyboard.type('balcony');
  await page.keyboard.press('Enter');
  await page.waitForURL(/#today/);
  await page.waitForFunction(() => document.activeElement?.textContent?.includes('balcony'));
  await page.keyboard.press('Control+k');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog[open]').count(), 0);
});

await check('search and tag filter', async () => {
  await go('all');
  await page.getByRole('searchbox').fill('landlord');
  assert.deepEqual(await texts(page.locator('.view')), ['Call the landlord']);
  await page.getByRole('searchbox').fill('');
  await page.getByRole('group', { name: 'Filter by tag' }).getByRole('button', { name: '#sleep' }).click();
  assert.equal((await texts(page.locator('.view'))).length, 2);
});

await check('theme toggle flips, persists, and returns to following the system', async () => {
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme ?? 'system');
  await page.getByRole('button', { name: 'Switch to dark' }).click();
  assert.equal(await theme(), 'dark');
  await page.reload();
  assert.equal(await theme(), 'dark');
  await page.getByRole('button', { name: 'Switch to light' }).click();
  assert.equal(await theme(), 'system');
});

await check('clear sample data keeps your own items, and can be undone', async () => {
  const mine = (await stored()).filter((i) => !i.sample).length;
  const all = (await stored()).length;
  await page.getByRole('button', { name: 'Clear sample data' }).click();
  assert.equal((await stored()).length, mine);
  await page.keyboard.press('Control+z');
  assert.equal((await stored()).length, all);
});

await check('export JSON and Markdown, then import the JSON back', async () => {
  await go('all');
  const save = async (label) => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: label }).click()]);
    return readFileSync(await download.path(), 'utf8');
  };
  const json = await save('Export JSON');
  assert.match(await save('Export Markdown'), /## Threads/);
  const before = await stored();
  await add('! added after export');
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await page.locator('.toast', { hasText: 'Imported' }).waitFor();
  assert.deepEqual(await stored(), before);
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{oops') });
  await page.locator('.toast', { hasText: 'nothing changed' }).waitFor();
  assert.deepEqual(await stored(), before);
});

await check('corrupt storage does not crash and is backed up', async () => {
  await page.evaluate(() => localStorage.setItem('lists.data', '{broken'));
  await page.reload();
  await page.locator('.toast', { hasText: 'backup' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('lists.backup')), '{broken');
});

await check('reduced motion removes animation', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go('today');
  await add('quiet');
  const duration = await row('quiet').evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
  assert.ok(duration < 0.001, `${duration}s`);
});

await check('no console errors', async () => assert.deepEqual(errors, []));

await browser.close();
await server.close();
console.log(failed ? `${failed} check(s) failed` : 'All checks passed.');
process.exit(failed ? 1 : 0);
