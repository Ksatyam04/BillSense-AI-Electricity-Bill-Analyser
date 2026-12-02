import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { importBill } from '../docs/import.mjs';

const sample = await readFile(new URL('../docs/sample.txt', import.meta.url));
const file = (contents, name = 'synthetic.txt') => new File([contents], name);
const input = (tariff, usage) => `BillSense synthetic bill v1\ntariff=${tariff}\nkwh=${usage}`;

test('itemizes the downloadable sample using independently calculated paise values', async () => {
  const { tariff, units, charges } = await importBill(file(sample));
  assert.equal(tariff, 'Apartment sample');
  assert.equal(units, 187);
  // 75 × 320 + 100 × 610 + 12 × 840 = 95080. Fuel rounds to 2852.
  // Adding the 11500 fixed charge gives 109432 before duty, which rounds to 5472.
  assert.deepEqual(charges.rows.map(({ used, amount }) => [used, amount]), [
    [75, 24000], [100, 61000], [12, 10080],
  ]);
  assert.deepEqual([charges.energy, charges.fixed, charges.fuel, charges.duty, charges.total], [
    95080, 11500, 2852, 5472, 114904,
  ]);
});

test('accepts the supported line endings, an optional BOM, and usage endpoints', async () => {
  const zero = await importBill(file('\uFEFF' + input('household', '0').replaceAll('\n', '\r\n') + '\r\n', 'zero.TXT'));
  assert.equal(zero.charges.total, 8840);
  const maximum = await importBill(file(input('household', '5000')));
  assert.equal(maximum.charges.total, 4198298);
});

test('rejects unsupported, empty, oversized, unreadable, and malformed UTF-8 files', async () => {
  await assert.rejects(importBill(), /synthetic \.txt or \.csv/);
  await assert.rejects(importBill(file(sample, 'sample.pdf')), /synthetic \.txt or \.csv/);
  await assert.rejects(importBill(file('')), /between 1 and 256 bytes/);
  await assert.rejects(importBill(file('a'.repeat(257))), /between 1 and 256 bytes/);
  await assert.rejects(importBill(file(Uint8Array.of(0xc3, 0x28))), /UTF-8/);
  await assert.rejects(importBill({
    name: 'unreadable.txt', size: 40,
    async arrayBuffer() { throw new Error('File is unavailable'); },
  }), /could not be read/);
});

test('imports one synthetic CSV record through the same tariff calculator', async () => {
  const result = await importBill(file('\uFEFFtariff,kwh\r\napartment,215\r\n', 'synthetic.CSV'));
  assert.equal(result.units, 215);
  assert.deepEqual(result.charges.rows.map(slab => slab.amount), [24_000, 61_000, 33_600]);
  assert.equal(result.charges.total, 140_341);
  for (const csv of ['tariff,kwh', 'kwh,tariff\n215,apartment', 'tariff,kwh\napartment,215,extra',
    'tariff,kwh\napartment,215\nhousehold,140']) {
    await assert.rejects(importBill(file(csv, 'invalid.csv')), /CSV header/);
  }
  await assert.rejects(importBill(file('tariff,kwh\napartment,=2+2', 'invalid.csv')), /whole kWh/);
});

test('rejects malformed records, unknown tariffs, and usage outside the format', async () => {
  for (const bad of ['%PDF-1.4', 'BillSense synthetic bill v1\ntariff=apartment',
    input('apartment', '187') + '\naccount=synthetic', input('apartment', '187') + '\n\n',
    input('apartment', '187').replace('v1', 'v2')]) {
    await assert.rejects(importBill(file(bad)), /three-line/);
  }
  for (const tariff of ['unknown', '__proto__', 'household ']) {
    await assert.rejects(importBill(file(input(tariff, '187'))), /sample tariff/);
  }
  for (const usage of ['', '0187', '1.5', '-1', '5001', '1e2', '187 ', '187\r', '187\u2028']) {
    await assert.rejects(importBill(file(input('apartment', usage))), /whole kWh/, usage);
  }
});
