import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../docs/', import.meta.url);
const files = await readdir(root);
assert.equal(files.length, 4);
assert.ok(files.every(file => /^(?:index\.html|[a-z]+\.(?:mjs|css))$/.test(file)));
let bytes = 0;
for (const name of files) {
  const content = await readFile(new URL(name, root), 'utf8');
  bytes += Buffer.byteLength(content);
  assert.doesNotMatch(content, /\b(?:https?:\/\/|localStorage|sessionStorage|getUserMedia|XMLHttpRequest|fetch\()/);
}
const html = await readFile(new URL('index.html', root), 'utf8');
assert.match(html, /Content-Security-Policy.+connect-src 'none'/);
assert.ok(bytes < 32768);
console.log('Static demo validated:', files.length, 'files and', bytes, 'bytes.');
