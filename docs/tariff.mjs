export const tariffs = Object.freeze({
  household: {
    name: 'Household sample', fixed: 8500, fuelPercent: 5, dutyPercent: 4,
    slabs: [[100, 350], [200, 575], [5000, 780]],
  },
  apartment: {
    name: 'Apartment sample', fixed: 11500, fuelPercent: 3, dutyPercent: 5,
    slabs: [[75, 320], [175, 610], [5000, 840]],
  },
});

export function bill(tariffId, units) {
  if (!Object.hasOwn(tariffs, tariffId)) throw new RangeError('Choose a sample tariff.');
  if (!Number.isSafeInteger(units) || units < 0 || units > 5000) {
    throw new RangeError('Enter a whole number from 0 to 5,000 kWh.');
  }

  const tariff = tariffs[tariffId];
  let previous = 0;
  const rows = tariff.slabs.map(([limit, rate]) => {
    const first = previous + 1;
    const used = Math.max(0, Math.min(units, limit) - previous);
    previous = limit;
    return { first, limit, rate, used, amount: used * rate };
  });
  const energy = rows.reduce((sum, row) => sum + row.amount, 0);
  const fuel = Math.round(energy * tariff.fuelPercent / 100);
  const subtotal = energy + tariff.fixed + fuel;
  const duty = Math.round(subtotal * tariff.dutyPercent / 100);
  return { rows, energy, fixed: tariff.fixed, fuel, duty, total: subtotal + duty };
}
