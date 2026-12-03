import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { reviewServer, maxPdfBytes } from '../review/server.mjs';
import { syntheticPdf } from '../review/synthetic-pdf.mjs';

const header = 'BillSense synthetic electricity bill v1';
const lines = [header, 'Tariff: apartment', 'Consumption: 206 kWh'];
const fresh = syntheticPdf([lines]);

async function start(t, options) {
  const server = reviewServer(options).listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
}

const extract = (url, body, headers = {}) => fetch(`${url}/extract`, {
  method: 'POST', headers: { 'Content-Type': 'application/pdf', ...headers }, body,
});

test('the local HTTP reader extracts selectable text without calculating or storing a bill', async t => {
  const url = await start(t);
  const download = await fetch(`${url}/sample.pdf`);
  assert.equal(download.status, 200);
  assert.match(download.headers.get('content-disposition'), /attachment.*billsense-synthetic\.pdf/);
  assert.equal((await extract(url, await download.arrayBuffer())).status, 200);
  const response = await extract(url, fresh);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('set-cookie'), null);
  assert.deepEqual(await response.json(), { text: lines.join('\n'), tariff: 'apartment', usage: '206' });
  const uncertain = await extract(url, syntheticPdf([[header, 'Tariff: other', 'Consumption: 206.5 kWh']]));
  assert.equal(uncertain.status, 200);
  assert.deepEqual(await uncertain.json(), {
    text: `${header}\nTariff: other\nConsumption: 206.5 kWh`, tariff: 'other', usage: '206.5',
  });
  assert.equal((await fetch(`${url}/demo/`)).status, 200);
  const dashboard = await fetch(`${url}/demo/original/`);
  assert.equal(dashboard.status, 200);
  assert.match(await dashboard.text(), /Import TXT or CSV/);
  for (const asset of ['original.css', 'original.mjs']) {
    assert.equal((await fetch(`${url}/demo/original/${asset}`)).status, 200);
  }
  assert.equal((await fetch(`${url}/SPEC.md`)).status, 404);
});

test('the local HTTP reader rejects unsupported formats, layouts and sizes', async t => {
  const url = await start(t);
  const probes = [
    [fresh, 415, /synthetic PDF/, { 'Content-Type': 'text/plain' }],
    [Buffer.from('tariff,kwh\napartment,206'), 415, /PDF header/],
    [Buffer.from('%PDF-1.4\n'), 422, /could not be read/],
    [syntheticPdf([[]]), 422, /No selectable text/],
    [syntheticPdf([lines, []]), 422, /one-page PDF/],
    [syntheticPdf([[...lines, 'Extra line']]), 422, /three-line/],
    [syntheticPdf([[header, 'Tariff: apartment', 'Consumption: 206 MWh']]), 422, /three-line/],
    [Buffer.alloc(maxPdfBytes + 1), 413, /128 KiB/],
    [Buffer.alloc(0), 413, /128 KiB/],
    [fresh, 403, /loopback/, { Origin: 'http://example.invalid' }],
  ];
  for (const [bytes, status, message, headers] of probes) {
    const response = await extract(url, bytes, headers);
    assert.equal(response.status, status);
    assert.match(await response.text(), message);
  }
  assert.equal((await extract(url, fresh)).status, 200);
});

test('an unavailable parser returns a local setup error without a fallback', async t => {
  const url = await start(t, { executable: 'billsense-test-missing-pdftotext' });
  const response = await extract(url, fresh);
  assert.equal(response.status, 503);
  assert.match(await response.text(), /local PDF reader is unavailable/);
});
