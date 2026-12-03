import { bill } from '../tariff.mjs';

const form = document.querySelector('#bill-entry');
const dashboard = document.querySelector('#db-content');
const notice = document.querySelector('#m-notice');
const charges = document.querySelector('#charge-rows');
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const money = paise => inr.format(paise / 100);

form.addEventListener('input', () => {
  dashboard.hidden = true;
  notice.textContent = 'Select Calculate bill to update the total.';
});

function calculate({ initial = false } = {}) {
  try {
    const input = new FormData(form);
    const units = input.get('units').trim();
    if (!/^\d{1,4}$/.test(units)) throw new RangeError('Enter a whole number from 0 to 5,000 kWh.');
    const result = bill(input.get('tariff'), Number(units));
    document.querySelector('#kv-u').textContent = String(Number(units));
    document.querySelector('#kv-a').textContent = money(result.total);
    document.querySelector('#kv-e').textContent = money(result.energy);
    document.querySelector('#kv-sample').textContent = initial ? 'Starting example' : 'Latest calculation';
    const lines = [['Energy', result.energy], ['Fixed charge', result.fixed], ['Fuel surcharge', result.fuel],
      ['Duty', result.duty], ['Total', result.total]];
    charges.replaceChildren(...lines.map(([label, amount]) => {
      const row = document.createElement('div');
      row.className = 'sr';
      const term = document.createElement('dt');
      term.className = 'sl';
      term.textContent = label;
      const value = document.createElement('dd');
      value.className = 'sv';
      value.textContent = money(amount);
      row.append(term, value);
      return row;
    }));
    dashboard.hidden = false;
    notice.textContent = initial ? '' : 'Calculated ' + money(result.total) + '.';
  } catch (error) {
    dashboard.hidden = true;
    charges.replaceChildren();
    notice.textContent = error.message;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  calculate();
});
calculate({ initial: true });
