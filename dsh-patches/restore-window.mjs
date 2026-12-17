// 把 DSH 主窗口尺寸还原成安装包原值（1280x820）。
// 用法：node restore-window.mjs
import { open } from 'node:fs/promises';

const ASAR = 'D:\\Users\\51993\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\app.asar';
const ENTRY = 'lib/main.js';
const SWAPS = [
  ['width: 1160,', 'width: 1280,'],
  ['height: 700,', 'height: 820,'],
];

const fh = await open(ASAR, 'r+');
const head = Buffer.alloc(16);
await fh.read(head, 0, 16, 0);
const jsonSize = head.readUInt32LE(12);
const jsonBuf = Buffer.alloc(jsonSize);
await fh.read(jsonBuf, 0, jsonSize, 16);
const header = JSON.parse(jsonBuf.toString('utf8'));
const baseOffset = 16 + jsonSize;

let node = header;
for (const p of ENTRY.split('/')) node = node.files[p];
const start = baseOffset + Number(node.offset);
const body = Buffer.alloc(node.size);
await fh.read(body, 0, node.size, start);

for (const [from, to] of SWAPS) {
  const needle = Buffer.from(from, 'latin1');
  const at = body.indexOf(needle);
  if (at < 0) { console.log('skip (already restored?): ' + from); continue; }
  if (body.indexOf(needle, at + 1) !== -1) throw new Error('ambiguous match: ' + from);
  await fh.write(Buffer.from(to, 'latin1'), 0, to.length, start + at);
  console.log(`${from} -> ${to} @${start + at}`);
}
await fh.close();
console.log('done — 重启 DSH 生效');
