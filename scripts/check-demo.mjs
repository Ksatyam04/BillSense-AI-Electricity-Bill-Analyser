import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../docs/', import.meta.url);
const files = await readdir(root);
assert.deepEqual(files.sort(), ['bill.css', 'bill.mjs', 'import.mjs', 'index.html', 'original', 'sample.txt', 'tariff.mjs']);
let bytes = 0;
for (const name of files.filter(file => file !== 'original')) {
  const content = await readFile(new URL(name, root), 'utf8');
  bytes += Buffer.byteLength(content);
  assert.doesNotMatch(content, /\b(?:https?:\/\/|localStorage|sessionStorage|getUserMedia|XMLHttpRequest|fetch\()/);
}
const html = await readFile(new URL('index.html', root), 'utf8');
assert.match(html, /Content-Security-Policy.+connect-src 'none'/);
assert.match(html, /href="sample\.txt" download/);
assert.ok(bytes < 32768);
const original = new URL('original/', root);
assert.deepEqual((await readdir(original)).sort(), ['index.html', 'original.css', 'original.mjs']);
const board = await readFile(new URL('index.html', original), 'utf8');
const script = await readFile(new URL('original.mjs', original), 'utf8');
const styles = await readFile(new URL('original.css', original), 'utf8');
assert.match(board, /connect-src 'none'/);
assert.doesNotMatch(board, /<script\s+[^>]*https?:|\son\w+\s*=|type="password"/i);
assert.doesNotMatch(script, /\b(?:https?:\/\/|localStorage|sessionStorage|XMLHttpRequest|fetch\()/);
assert.match(script, /from '\.\.\/tariff\.mjs'/);
assert.doesNotMatch(styles, /@import|url\(['"]?https?:/i);
assert.ok(Buffer.byteLength(board + script + styles) < 65536);
console.log('Static demo validated:', files.length, 'files and', bytes, 'bytes.');
