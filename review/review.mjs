import { bill, tariffs } from '/demo/tariff.mjs';

const get = id => document.getElementById(id);
const fileInput = get('document');
const review = get('review');
const source = get('source');
const tariff = get('review-tariff');
const usage = get('review-usage');
const result = get('result');
const extractionStatus = get('extract-status');
const confirmStatus = get('confirm-status');
const rows = get('result-charges');
const resultTotal = get('result-total');
const resultInputs = get('result-inputs');
const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const money = paise => format.format(paise / 100);
let extractionId = 0;

function clearResult() {
  result.hidden = true;
  resultTotal.textContent = '';
  resultInputs.textContent = '';
  rows.replaceChildren();
  confirmStatus.textContent = '';
  tariff.removeAttribute('aria-invalid');
  usage.removeAttribute('aria-invalid');
}

function clearReview() {
  extractionId += 1;
  review.hidden = true;
  source.textContent = '';
  tariff.value = '';
  usage.value = '';
  extractionStatus.textContent = '';
  clearResult();
}

fileInput.addEventListener('change', clearReview);
get('upload').addEventListener('submit', async event => {
  event.preventDefault();
  clearReview();
  const id = extractionId;
  const file = fileInput.files[0];
  if (!file || !/\.pdf$/i.test(file.name)) {
    extractionStatus.textContent = 'Choose a synthetic PDF.';
    return;
  }
  if (file.size < 1 || file.size > 128 * 1024) {
    extractionStatus.textContent = 'Choose a PDF between 1 byte and 128 KiB.';
    return;
  }
  extractionStatus.textContent = 'Extracting text…';
  try {
    const response = await fetch('/extract', {
      method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: file,
    });
    if (!response.ok) throw new Error(await response.text());
    const extracted = await response.json();
    if (id !== extractionId) return;
    source.textContent = extracted.text;
    tariff.value = Object.hasOwn(tariffs, extracted.tariff) ? extracted.tariff : '';
    usage.value = extracted.usage;
    review.hidden = false;
    extractionStatus.textContent = 'Text extracted. Check the fields before calculating.';
  } catch (error) {
    if (id !== extractionId) return;
    extractionStatus.textContent = error instanceof TypeError ? 'The local PDF reader could not be reached.' : error.message;
  }
});

get('confirm').addEventListener('input', clearResult);
get('confirm').addEventListener('submit', event => {
  event.preventDefault();
  if (review.hidden) return;
  clearResult();
  if (!Object.hasOwn(tariffs, tariff.value)) {
    confirmStatus.textContent = 'Choose a sample tariff.';
    tariff.setAttribute('aria-invalid', 'true');
    tariff.focus();
    return;
  }
  const units = Number(usage.value);
  if (!/^[0-9]{1,4}$/.test(usage.value) || units > 5000) {
    confirmStatus.textContent = 'Enter a whole number from 0 to 5,000 kWh.';
    usage.setAttribute('aria-invalid', 'true');
    usage.focus();
    return;
  }

  const charges = bill(tariff.value, units);
  const items = charges.rows.map(({ first, limit, rate, used, amount }) =>
    [`${first}–${limit} kWh · ${used} kWh × ${money(rate)}/kWh`, amount]);
  items.push(['Fixed charge', charges.fixed], ['Fuel surcharge', charges.fuel], ['Duty', charges.duty]);
  for (const [label, amount] of items) {
    const row = rows.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    row.insertCell().textContent = money(amount);
  }
  resultInputs.textContent = `${tariffs[tariff.value].name} · ${units} kWh`;
  resultTotal.textContent = money(charges.total);
  result.hidden = false;
  confirmStatus.textContent = `Total ${resultTotal.textContent}.`;
});
