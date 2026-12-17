import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const DIR = 'C:\\Users\\51993\\.dsh\\storages\\session_projcache\\sessions';
const files = (await readdir(DIR)).filter(f => f.endsWith('.json'));

const rows = [];
let sum = { uncached: 0, output: 0, cacheRead: 0, cacheWrite: 0, steps: 0, turns: 0 };

for (const f of files) {
  const raw = await readFile(join(DIR, f), 'utf8');
  const j = JSON.parse(raw);
  const r = j.record;
  const usage = r.rows.tokenUsage?.val;
  const stats = r.rows.sessionStats?.val;
  const ctx = r.rows.contextBreakdown?.val;
  const title = r.rows.title?.val ?? '';
  if (!usage) { rows.push({ file: f, title, note: 'no usage yet' }); continue; }
  const t = usage.totals;
  sum.uncached += t.uncachedInputTokens ?? 0;
  sum.output += t.outputTokens ?? 0;
  sum.cacheRead += t.cacheReadTokens ?? 0;
  sum.cacheWrite += t.cacheWriteTokens ?? 0;
  sum.steps += stats?.steps ?? 0;
  sum.turns += stats?.turns ?? 0;
  rows.push({
    title,
    turns: stats?.turns ?? 0,
    steps: stats?.steps ?? 0,
    uncachedInput: t.uncachedInputTokens ?? 0,
    cacheRead: t.cacheReadTokens ?? 0,
    output: t.outputTokens ?? 0,
    surfaceTokens: ctx?.surfaceTokens ?? null,
    breakdown: ctx?.breakdown ?? null
  });
}

console.log(JSON.stringify({ sessions: rows, sum }, null, 2));
const billed = sum.uncached + sum.output;
console.log(`\n未命中缓存输入 ${sum.uncached.toLocaleString()} + 输出 ${sum.output.toLocaleString()} = ${billed.toLocaleString()}`);
console.log(`缓存命中输入 ${sum.cacheRead.toLocaleString()}`);
console.log(`总计（含缓存命中） ${(sum.uncached + sum.output + sum.cacheRead).toLocaleString()}`);
