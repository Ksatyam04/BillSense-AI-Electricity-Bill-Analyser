import { bill } from './tariff.mjs';

const get = id => document.getElementById(id);
const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const money = paise => format.format(paise / 100);

function row(label, current, proposed) {
  const item = document.createElement('tr');
  const title = document.createElement('th');
  title.scope = 'row';
  title.textContent = label;
  item.append(title);
  for (const text of [current, proposed]) {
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
    ['Energy', 'energy'], ['Fixed charge', 'fixed'], ['Fuel surcharge', 'fuel'], ['Duty', 'duty'],
  ].map(([name, field]) => row(name, money(current[field]), money(proposed[field]))));
  get('slabs').replaceChildren(...current.rows.map(({ first, limit, rate, used }, index) =>
    row(`${first}–${limit} kWh · ${money(rate)}/kWh`, `${used} kWh`, `${proposed.rows[index].used} kWh`)));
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
