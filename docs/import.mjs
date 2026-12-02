import { bill, tariffs } from './tariff.mjs';

const maxBytes = 256;

export async function importBill(file) {
  if (!file || !/\.(?:txt|csv)$/i.test(file.name)) {
    throw new Error('Choose a BillSense synthetic .txt or .csv file.');
  }
  if (file.size === 0 || file.size > maxBytes) {
    throw new Error(`Choose a file between 1 and ${maxBytes} bytes.`);
  }

  let bytes;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new Error('The selected file could not be read.');
  }

  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('The file must use UTF-8 text.');
  }

  const lines = text.replace(/\r?\n$/, '').split(/\r?\n/);
  const [tariffId, usage] = /\.csv$/i.test(file.name) ? csvFields(lines) : textFields(lines);
  if (!Object.hasOwn(tariffs, tariffId)) {
    throw new Error('Use household or apartment as the sample tariff.');
  }
  if (!/^(?:0|[1-9][0-9]{0,3})$/.test(usage) || Number(usage) > 5000) {
    throw new Error('Use a whole kWh value from 0 to 5,000 without leading zeros.');
  }

  const units = Number(usage);
  return { tariff: tariffs[tariffId].name, units, charges: bill(tariffId, units) };
}

function textFields(lines) {
  const [header, tariffLine, usageLine] = lines;
  if (lines.length !== 3 || header !== 'BillSense synthetic bill v1' ||
      !tariffLine.startsWith('tariff=') || !usageLine.startsWith('kwh=')) {
    throw new Error('The file must match the three-line BillSense synthetic bill format.');
  }

  return [tariffLine.slice('tariff='.length), usageLine.slice('kwh='.length)];
}

function csvFields(lines) {
  const [header, record] = lines;
  const fields = record?.split(',');
  if (lines.length !== 2 || header !== 'tariff,kwh' || fields?.length !== 2) {
    throw new Error('Use the CSV header tariff,kwh followed by one unquoted record.');
  }
  return fields;
}
