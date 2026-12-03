import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { syntheticPdf } from './synthetic-pdf.mjs';

export const maxPdfBytes = 128 * 1024;
const loopback = '127.0.0.1';
const pdfType = 'application/pdf';
const textType = 'text/plain; charset=utf-8';
const format = /^BillSense synthetic electricity bill v1\nTariff: ([A-Za-z][A-Za-z0-9-]{0,23})\nConsumption: ([0-9]{1,6}(?:\.[0-9]{1,3})?) kWh$/u;
const staticFiles = new Map([
  ['/', ['./index.html', 'text/html']],
  ['/review.css', ['./review.css', 'text/css']],
  ['/review.mjs', ['./review.mjs', 'text/javascript']],
  ['/demo/', ['../docs/index.html', 'text/html']],
  ['/demo/bill.css', ['../docs/bill.css', 'text/css']],
  ['/demo/bill.mjs', ['../docs/bill.mjs', 'text/javascript']],
  ['/demo/import.mjs', ['../docs/import.mjs', 'text/javascript']],
  ['/demo/tariff.mjs', ['../docs/tariff.mjs', 'text/javascript']],
  ['/demo/sample.txt', ['../docs/sample.txt', 'text/plain']],
  ['/demo/original/', ['../docs/original/index.html', 'text/html']],
  ['/demo/original/original.css', ['../docs/original/original.css', 'text/css']],
  ['/demo/original/original.mjs', ['../docs/original/original.mjs', 'text/javascript']],
]);

function pdfText(executable, bytes) {
  return new Promise((resolve, reject) => {
    const child = execFile(executable, ['-f', '1', '-l', '2', '-enc', 'UTF-8', '-', '-'], {
      timeout: 8000, maxBuffer: 16 * 1024, encoding: 'utf8', windowsHide: true,
    }, (error, stdout) => error ? reject(error) : resolve(stdout));
    // A parser that rejects early can close its input before all bytes are written.
    child.stdin.on('error', () => {});
    child.stdin.end(bytes);
  });
}

const send = (response, status, message, type = textType) => {
  response.writeHead(status, { 'Content-Type': type });
  response.end(message);
};

async function extract(request, response, executable) {
  if (request.headers['content-type'] !== pdfType) {
    return send(response, 415, 'Choose a synthetic PDF.');
  }
  const length = Number(request.headers['content-length']);
  if (!Number.isSafeInteger(length) || length < 1 || length > maxPdfBytes) {
    return send(response, 413, 'Choose a PDF between 1 byte and 128 KiB.');
  }

  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  if (!/^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(bytes.subarray(0, 12).toString('ascii'))) {
    return send(response, 415, 'The file does not have a supported PDF header.');
  }

  let raw;
  try {
    raw = await pdfText(executable, bytes);
  } catch (error) {
    if (['ENOENT', 'EACCES'].includes(error.code)) {
      return send(response, 503, 'The local PDF reader is unavailable. Check the pdftotext setup.');
    }
    return send(response, 422, 'The PDF could not be read within the local limits. Use the synthetic sample layout.');
  }
  const pages = raw.split('\f');
  if (pages.length > 2) return send(response, 422, 'Use a one-page PDF.');
  const text = pages[0].replaceAll('\r\n', '\n').trim();
  if (!text) return send(response, 422, 'No selectable text was found. Use a text-based PDF.');
  const fields = format.exec(text);
  if (!fields) return send(response, 422, 'The extracted text does not match the three-line synthetic PDF layout.');
  return send(response, 200, JSON.stringify({ text, tariff: fields[1], usage: fields[2] }), 'application/json');
}

export function reviewServer({ executable = process.env.BILLSENSE_PDFTOTEXT || 'pdftotext' } = {}) {
  const server = createServer({ requestTimeout: 10_000, headersTimeout: 5000 }, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    const host = `${loopback}:${server.address().port}`;
    if (request.headers.host !== host || (request.headers.origin && request.headers.origin !== `http://${host}`)) {
      return send(response, 403, 'Use the loopback review page.');
    }

    try {
      if (request.method === 'POST' && request.url === '/extract') return await extract(request, response, executable);
      if (request.method === 'GET' && request.url === '/sample.pdf') {
        response.setHeader('Content-Disposition', 'attachment; filename="billsense-synthetic.pdf"');
        return send(response, 200, syntheticPdf(), pdfType);
      }
      const asset = request.method === 'GET' && staticFiles.get(request.url);
      if (asset) {
        const [file, type] = asset;
        return send(response, 200, await readFile(new URL(file, import.meta.url)), `${type}; charset=utf-8`);
      }
      return send(response, 404, 'Page not found.');
    } catch {
      if (!response.destroyed) return send(response, 500, 'The local request could not be completed.');
    }
  });
  return server;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  reviewServer().listen(5510, loopback, () => console.log(`BillSense review at http://${loopback}:5510/`));
}
