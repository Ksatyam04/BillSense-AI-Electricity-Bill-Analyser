import { bill } from './tariff.mjs';
import { importBill } from './import.mjs';

const get = id => document.getElementById(id);
const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const money = paise => format.format(paise / 100);
const additionalCharges = [['Fixed charge', 'fixed'], ['Fuel surcharge', 'fuel'], ['Duty', 'duty']];
const slabLabel = ({ first, limit, rate }) => `${first}–${limit} kWh · ${money(rate)}/kWh`;

function row(label, ...values) {
  const item = document.createElement('tr');
  const title = document.createElement('th');
  title.scope = 'row';
  title.textContent = label;
  item.append(title);
  for (const text of values) {
    const cell = document.createElement('td');
    cell.textContent = text;
    item.append(cell);
  }
  return item;
}

function render() {
  const key = get('tariff').value;
  const current = bill(key, get('baseline').valueAsNumber);
  const proposed = bill(key, get('proposed').valueAsNumber);
  const difference = current.total - proposed.total;
  const label = difference === 0 ? 'No change' : difference > 0 ? 'Estimated saving' : 'Additional cost';
  get('current-total').textContent = money(current.total);
  get('proposed-total').textContent = money(proposed.total);
  get('difference-label').textContent = label;
  get('difference').textContent = money(Math.abs(difference));
  get('charges').replaceChildren(...[
    ['Energy', 'energy'], ...additionalCharges,
  ].map(([name, field]) => row(name, money(current[field]), money(proposed[field]))));
  get('slabs').replaceChildren(...current.rows.map((slab, index) =>
    row(slabLabel(slab), `${slab.used} kWh`, `${proposed.rows[index].used} kWh`)));
  return label + ': ' + money(Math.abs(difference));
}

get('scenario').addEventListener('submit', event => {
  event.preventDefault();
  try {
    get('notice').textContent = render();
  } catch (error) {
    get('notice').textContent = error.message;
  }
});
render();

const fileInput = get('bill-file');
const importNotice = get('import-notice');
const importResult = get('import-result');

function clearImport() {
  importResult.hidden = true;
  get('import-details').textContent = '';
  get('import-charges').replaceChildren();
  get('import-total').textContent = '';
  importNotice.textContent = '';
}

fileInput.addEventListener('change', clearImport);
get('import').addEventListener('submit', async event => {
  event.preventDefault();
  clearImport();
  const file = fileInput.files[0];
  let imported;
  try {
    imported = await importBill(file);
  } catch (error) {
    if (fileInput.files[0] === file) importNotice.textContent = error.message;
    return;
  }
  if (fileInput.files[0] !== file) return;

  const { tariff, units, charges } = imported;
  get('import-details').textContent = `${tariff} · ${units} kWh`;
  get('import-charges').replaceChildren(
    ...charges.rows.map(slab => row(`${slabLabel(slab)} × ${slab.used} kWh`, money(slab.amount))),
    ...additionalCharges.map(([name, field]) => row(name, money(charges[field]))),
  );
  const total = money(charges.total);
  get('import-total').textContent = total;
  importResult.hidden = false;
  importNotice.textContent = `Imported ${units} kWh. Total ${total}.`;
});
