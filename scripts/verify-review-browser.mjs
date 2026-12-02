import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { reviewServer } from '../review/server.mjs';
import { syntheticPdf } from '../review/synthetic-pdf.mjs';

const [option, ...extra] = process.argv.slice(2);
assert.ok((!option || option === '--capture') && !extra.length, 'Usage: node scripts/verify-review-browser.mjs [--capture]');
const output = option && join('test-results', `L03-local-${new Date().toISOString().replace(/[:.]/g, '-')}`);
if (output) await mkdir(output, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const header = 'BillSense synthetic electricity bill v1';
const lines = [header, 'Tariff: apartment', 'Consumption: 206 kWh'];
const fixture = (name, buffer, mimeType = 'application/pdf') => ({ name, mimeType, buffer });
const fresh = fixture('apartment-206.pdf', syntheticPdf([lines]));
const uncertain = fixture('review.pdf', syntheticPdf([[header, 'Tariff: other', 'Consumption: 206.5 kWh']]));
const textless = fixture('textless.pdf', syntheticPdf([[]]));
const csv = fixture('synthetic.csv', Buffer.from('tariff,kwh\napartment,215\n'), 'text/csv');
const server = reviewServer().listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;

async function verify(browser, width, height) {
  const viewport = { width, height };
  const record = output && process.env.PLAYWRIGHT_BROWSERS_PATH && width === 1440;
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce',
    recordVideo: record ? { dir: output, size: viewport } : undefined });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const requests = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    requests.push([route.request().method(), url.href]);
    return url.origin === base ? route.continue() : route.abort();
  });
  const key = `${width}x${height}`;
  const capture = name => output && page.screenshot({ path: join(output, `${key}-${name}.png`), fullPage: true });
  const hold = () => record && new Promise(resolve => setTimeout(resolve, 1600));

  try {
    assert.equal((await page.goto(base)).status(), 200);
    const upload = page.getByLabel('Bill document');
    const extract = page.getByRole('button', { name: 'Extract fields' });
    const confirm = page.getByRole('button', { name: 'Confirm and calculate' });
    const usage = page.getByLabel('Usage (kWh)');
    const tariff = page.getByLabel('Sample tariff');
    const result = page.locator('#result');
    assert.equal(await result.isHidden(), true);
    assert.equal(await confirm.isHidden(), true);
    await capture('initial');

    const downloaded = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download a sample PDF' }).click();
    const sample = await downloaded;
    assert.equal(sample.suggestedFilename(), 'billsense-synthetic.pdf');
    assert.deepEqual(await readFile(await sample.path()), syntheticPdf());

    await upload.setInputFiles(fresh);
    await upload.focus();
    await page.keyboard.press('Tab');
    assert.equal(await extract.evaluate(button => button.matches(':focus-visible')), true);
    await page.keyboard.press('Enter');
    await confirm.waitFor({ state: 'visible' });
    assert.equal(await result.isHidden(), true);
    assert.equal(await tariff.inputValue(), 'apartment');
    assert.equal(await usage.inputValue(), '206');
    assert.equal(await page.locator('#source').innerText(), lines.join('\n'));
    await capture('extracted');
    await hold();

    await confirm.click();
    assert.equal(await page.locator('#result-total').innerText(), '₹1,321.65');
    await usage.fill('215.5');
    assert.equal(await result.isHidden(), true);
    await confirm.click();
    assert.equal(await page.locator('#confirm-status').innerText(), 'Enter a whole number from 0 to 5,000 kWh.');
    assert.equal(await usage.evaluate(input => input === document.activeElement), true);
    await usage.fill('215');
    await tariff.selectOption('household');
    await confirm.click();
    assert.equal(await page.locator('#result-inputs').innerText(), 'Household sample · 215 kWh');
    assert.equal(await page.locator('#result-total').innerText(), '₹1,226.26');
    assert.deepEqual(await page.locator('#result-charges td').allInnerTexts(),
      ['₹350.00', '₹575.00', '₹117.00', '₹85.00', '₹52.10', '₹47.16']);
    assert.equal(await page.locator('#source').innerText(), lines.join('\n'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.evaluate(axe);
    assert.deepEqual(await page.evaluate(async () => (await window.axe.run()).violations.map(({ id }) => id)), []);
    await page.locator('#result-total').scrollIntoViewIfNeeded();
    await capture('corrected');
    await hold();

    await upload.setInputFiles(textless);
    const rejection = page.waitForResponse(response => response.url() === `${base}/extract`);
    await extract.click();
    const rejected = await rejection;
    const message = 'No selectable text was found. Use a text-based PDF.';
    assert.equal(await rejected.text(), message);
    assert.equal(rejected.status(), 422);
    await page.getByText(message).waitFor();
    assert.equal(await page.locator('#source').textContent(), '');
    assert.equal(await confirm.isHidden(), true);
    assert.equal(await result.isHidden(), true);
    await capture('rejected');
    await hold();
    await upload.setInputFiles(uncertain);
    await extract.click();
    await confirm.waitFor({ state: 'visible' });
    assert.equal(await tariff.inputValue(), '');
    assert.equal(await usage.inputValue(), '206.5');
    await confirm.click();
    assert.equal(await page.locator('#confirm-status').innerText(), 'Choose a sample tariff.');
    assert.equal(await result.isHidden(), true);

    await page.getByRole('link', { name: 'Tariff simulator' }).click();
    await page.getByText('₹1,004.32', { exact: true }).waitFor();
    const staticInput = page.getByLabel('Synthetic bill file');
    const staticImport = page.getByRole('button', { name: 'Calculate imported bill' });
    await staticInput.setInputFiles(csv);
    await staticImport.click();
    await page.getByText('Imported 215 kWh. Total ₹1,403.41.').waitFor();
    assert.equal(await page.locator('#import-total').innerText(), '₹1,403.41');
    const txt = await readFile(new URL('../docs/sample.txt', import.meta.url));
    await staticInput.setInputFiles(fixture('sample.txt', txt, 'text/plain'));
    await staticImport.click();
    await page.getByText('Imported 187 kWh. Total ₹1,149.04.').waitFor();
    assert.equal(await page.locator('#import-total').innerText(), '₹1,149.04');
    assert.equal(await page.locator('#current-total').innerText(), '₹1,004.32');

    assert.deepEqual(errors, []);
    assert.equal(requests.filter(([method]) => method === 'POST').length, 3);
    assert.ok(requests.every(([method, url]) => url.startsWith(`${base}/`) &&
      (method === 'GET' || (method === 'POST' && url === `${base}/extract`))));
    console.log(`${key}: extraction, confirmation, correction, rejection, static CSV/TXT, accessibility and loopback traffic passed.`);
  } finally {
    await context.close();
  }
  if (record) await page.video().saveAs(join(output, 'workflow.webm'));
}

try {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    console.log(`Microsoft Edge ${browser.version()}`);
    for (const [width, height] of [[1440, 900], [1920, 1080], [768, 1024], [390, 844]]) await verify(browser, width, height);
    if (output) console.log(`Private captures at ${output}`);
  } finally {
    await browser.close();
  }
} finally {
  await new Promise(resolve => server.close(resolve));
}
