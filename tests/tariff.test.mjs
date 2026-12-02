import assert from 'node:assert/strict';
import test from 'node:test';
import { bill } from '../docs/tariff.mjs';

test('applies each marginal rate only to the units in that slab', () => {
  const result = bill('household', 215);
  assert.deepEqual(result.rows.map(({ used, amount }) => [used, amount]), [[100, 35000], [100, 57500], [15, 11700]]);
  assert.equal(result.total, result.energy + result.fixed + result.fuel + result.duty);
  assert.equal(result.total, 122626);
});

test('keeps fixed charges and applicable duty at zero consumption', () => {
  assert.equal(bill('household', 0).total, 8840);
});

test('handles tariff boundaries and rejects invalid scenarios', () => {
  assert.equal(bill('apartment', 75).rows[1].used, 0);
  assert.equal(bill('apartment', 76).rows[1].used, 1);
  for (const amount of [NaN, -1, 5001, 23.5, '10']) assert.throws(() => bill('household', amount), RangeError);
  assert.throws(() => bill('__proto__', 5), RangeError);
});
