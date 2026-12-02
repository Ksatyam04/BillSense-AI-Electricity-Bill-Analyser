import { bill, tariffs } from './tariff.mjs';

const maxBytes = 256;

export async function importBill(file) {
  if (!file || !/\.txt$/i.test(file.name)) {
    throw new Error('Choose a BillSense synthetic .txt file.');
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
  const [header, tariffLine, usageLine] = lines;
  if (lines.length !== 3 || header !== 'BillSense synthetic bill v1' ||
      !tariffLine.startsWith('tariff=') || !usageLine.startsWith('kwh=')) {
    throw new Error('The file must match the three-line BillSense synthetic bill format.');
  }

  const tariffId = tariffLine.slice('tariff='.length);
  if (!Object.hasOwn(tariffs, tariffId)) {
    throw new Error('Use household or apartment as the sample tariff.');
  }
  const usage = usageLine.slice('kwh='.length);
  if (!/^(?:0|[1-9][0-9]{0,3})$/.test(usage) || Number(usage) > 5000) {
    throw new Error('Use a whole kWh value from 0 to 5,000 without leading zeros.');
  }

  const units = Number(usage);
  return { tariff: tariffs[tariffId].name, units, charges: bill(tariffId, units) };
}
