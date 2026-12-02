import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const targets = {
  local: 'http://127.0.0.1:5500/',
  deployed: 'https://ksatyam04.github.io/BillSense-AI-Electricity-Bill-Analyser/',
};
const [target, option, ...extra] = process.argv.slice(2);
assert.ok(Object.hasOwn(targets, target) && (!option || option === '--capture') && !extra.length,
  'Usage: node scripts/verify-import-browser.mjs local|deployed [--capture]');

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = targets[target];
const root = fileURLToPath(new URL('../', import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: root });
const revision = target === 'deployed' ? '2f61e443bcc2501577cfb024f2dca1277393c68e' : git('rev-parse', 'HEAD').toString().trim();
const assets = ['index.html', 'bill.css', 'bill.mjs', 'import.mjs', 'sample.txt', 'tariff.mjs'];
const source = new Map();
for (const name of assets) {
  const bytes = target === 'deployed' ? git('show', `${revision}:docs/${name}`) : await readFile(join(root, 'docs', name));
  source.set(name, bytes);
}

const startedAt = new Date().toISOString();
const output = option && join(root, 'test-results', `L02-${target}-${startedAt.replace(/[:.]/g, '-')}`);
if (output) await mkdir(output, { recursive: true });

const fixture = (name, kwh, mimeType = 'text/plain') => ({
  name, mimeType, buffer: Buffer.from(`BillSense synthetic bill v1\ntariff=apartment\nkwh=${kwh}\n`),
});
const fresh = fixture('apartment-215.txt', 215);
const invalid = fixture('apartment-5001.txt', 5001);
const unsupported = { name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n') };
const viewports = [[1440, 900], [1920, 1080], [768, 1024], [390, 844]];
const browser = await chromium.launch({ channel: 'msedge' });
const receipt = {
  startedAt, target, url: base, sourceRevision: revision,
  browser: `Microsoft Edge ${browser.version()}`,
  playwright: require('playwright-core/package.json').version,
  axe: require('axe-core/package.json').version,
  assetsMatchRevision: target === 'deployed' || assets.every(name =>
    source.get(name).equals(git('show', `${revision}:docs/${name}`))),
  assets: Object.fromEntries(assets.map(name => [name, hash(source.get(name))])),
  fixtures: Object.fromEntries([fresh, invalid, unsupported].map(file => [file.name, hash(file.buffer)])),
  viewports: [],
  humanReview: 'pending',
};

async function verifyViewport(width, height) {
  const record = output && target === 'deployed' && width === 1440;
  const viewport = { width, height };
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, reducedMotion: 'reduce',
    recordVideo: record ? { dir: output, size: viewport } : undefined,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const requests = [];
  const responses = new Map();
  const errors = [];
  const captures = [];
  page.on('request', request => requests.push([request.method(), request.url()]));
  page.on('response', response => responses.set(response.url(), response));
  page.on('pageerror', error => errors.push(error.message));

  async function capture(state, holdMs = 0) {
    if (output) {
      const name = `${width}x${height}-${state}.png`;
      const image = await page.screenshot({ path: join(output, name), fullPage: true });
      captures.push({ name, sha256: hash(image) });
    }
    // Hold recorded states at normal speed so the input and amounts can be read.
    if (record && holdMs) await new Promise(resolve => setTimeout(resolve, holdMs));
  }

  async function expectImport(details, total, amounts) {
    await page.locator('#import-result').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#import-details').innerText(), details);
    assert.equal(await page.locator('#import-total').innerText(), total);
    assert.deepEqual(await page.locator('#import-charges td').allInnerTexts(), amounts);
  }

  async function expectRejection(message) {
    assert.equal(await page.locator('#import-notice').innerText(), message);
    assert.equal(await page.locator('#import-result').isHidden(), true);
    assert.equal(await page.locator('#import-total').textContent(), '');
    assert.equal(await page.locator('#import-charges tr').count(), 0);
  }

  try {
    const navigation = await page.goto(base, { waitUntil: 'load' });
    assert.equal(navigation.url(), base);
    assert.equal(await page.locator('#import-result').isHidden(), true);
    await capture('initial');

    await page.getByLabel('Current usage (kWh)').fill('215');
    await page.getByLabel('Proposed usage (kWh)').fill('0');
    await page.getByRole('button', { name: 'Compare bills' }).click();
    const comparison = ['₹1,226.26', '₹88.40', '₹1,137.86'];
    const typed = () => page.locator('#current-total, #proposed-total, #difference').allInnerTexts();
    assert.deepEqual(await typed(), comparison);
    assert.equal(await page.locator('#difference-label').innerText(), 'Estimated saving');

    const fileInput = page.getByLabel('Synthetic bill file');
    const submit = page.getByRole('button', { name: 'Calculate imported bill' });
    const downloaded = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download a sample file' }).click();
    const download = await downloaded;
    assert.equal(download.url(), base + 'sample.txt');
    assert.equal(download.suggestedFilename(), 'sample.txt');
    const sample = await readFile(await download.path());
    assert.deepEqual(sample, source.get('sample.txt'));
    await fileInput.setInputFiles({ name: 'sample.txt', mimeType: 'text/plain', buffer: sample });
    await submit.click();
    await expectImport('Apartment sample · 187 kWh', '₹1,149.04',
      ['₹240.00', '₹610.00', '₹100.80', '₹115.00', '₹28.52', '₹54.72']);

    await fileInput.setInputFiles(fresh);
    assert.deepEqual(await fileInput.evaluate(input => [...input.files].map(file => [file.name, file.size])),
      [[fresh.name, fresh.buffer.length]]);
    assert.equal(await page.locator('#import-result').isHidden(), true);
    await fileInput.focus();
    await page.keyboard.press('Tab');
    assert.equal(await submit.evaluate(button => button.matches(':focus-visible')), true);
    await capture('selected', 2500);
    await page.keyboard.press('Enter');
    await expectImport('Apartment sample · 215 kWh', '₹1,403.41',
      ['₹240.00', '₹610.00', '₹336.00', '₹115.00', '₹35.58', '₹66.83']);
    assert.deepEqual(await page.locator('#import-charges th').allInnerTexts(), [
      '1–75 kWh · ₹3.20/kWh × 75 kWh',
      '76–175 kWh · ₹6.10/kWh × 100 kWh',
      '176–5000 kWh · ₹8.40/kWh × 40 kWh',
      'Fixed charge', 'Fuel surcharge', 'Duty',
    ]);
    if (record) await page.locator('#import-total').scrollIntoViewIfNeeded();
    await capture('itemized', 4500);

    await fileInput.setInputFiles(invalid);
    assert.equal(await page.locator('#import-result').isHidden(), true);
    await submit.click();
    const invalidMessage = 'Use a whole kWh value from 0 to 5,000 without leading zeros.';
    await page.waitForFunction(message => document.getElementById('import-notice').textContent === message, invalidMessage);
    await expectRejection(invalidMessage);
    await capture('rejected', 4000);

    await fileInput.setInputFiles(unsupported);
    await submit.click();
    const unsupportedMessage = target === 'deployed' ? 'Choose a BillSense synthetic .txt file.' : 'Choose a BillSense synthetic .txt or .csv file.';
    await expectRejection(unsupportedMessage);
    await capture('unsupported', 3500);
    await fileInput.setInputFiles(fresh);
    await submit.click();
    await expectImport('Apartment sample · 215 kWh', '₹1,403.41',
      ['₹240.00', '₹610.00', '₹336.00', '₹115.00', '₹35.58', '₹66.83']);
    assert.deepEqual(await typed(), comparison);

    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.evaluate(axe);
    const audit = await page.evaluate(() => window.axe.run());
    assert.deepEqual(audit.violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)]), []);
    assert.deepEqual(errors, []);
    const allowed = assets.map(name => base + (name === 'index.html' ? '' : name));
    for (const [method, url] of requests) {
      assert.equal(method, 'GET');
      assert.ok(allowed.includes(url), `Unexpected request: ${url}`);
    }
    for (const name of assets.filter(name => name !== 'sample.txt')) {
      const response = responses.get(base + (name === 'index.html' ? '' : name));
      assert.equal(response?.status(), 200, name);
      assert.deepEqual(await response.body(), source.get(name), name);
    }
    receipt.viewports.push({ ...viewport, requests,
      download: { url: download.url(), sha256: hash(sample) }, captures, axeViolations: 0,
      sample: '₹1,149.04', fresh: '₹1,403.41', invalid: invalidMessage, unsupported: unsupportedMessage });
    console.log(`${target} ${width}×${height}: import, rejection, recovery, comparison and accessibility checks passed`);
  } finally {
    await context.close();
  }
  if (record) {
    const video = join(output, 'workflow.webm');
    await rename(await page.video().path(), video);
    receipt.video = { name: 'workflow.webm', sha256: hash(await readFile(video)), audio: 'none' };
  }
}

try {
  for (const [width, height] of viewports) await verifyViewport(width, height);
  if (output) {
    receipt.finishedAt = new Date().toISOString();
    await writeFile(join(output, 'capture-receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
    console.log(`Captures and receipt: ${output}`);
  }
} finally {
  await browser.close();
}
