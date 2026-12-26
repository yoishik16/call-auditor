// Compares the auditor with hand labels on invented law-firm calls.
// Usage: node eval/legal.mjs practice|tuning|heldout [phrases]
import { readFileSync } from 'node:fs';
import { parse } from '../src/parse.js';
import { audit } from '../src/engine.js';
import { RULEBOOK } from '../src/rulebook.js';
import { reader } from '../test/reader.mjs';
const at = p => readFileSync(new URL(p, import.meta.url), 'utf8');
export async function run(set, meaning = true) {
  const calls = parse(at(set === 'practice' ? '../data/practice-calls.txt' : `./${set}-calls.txt`), 'calls.txt'), read = meaning ? await reader() : null;
  if (read) await read.prepare(calls, RULEBOOK);
  const labels = JSON.parse(at(`./${set}-labels.json`)), r = { calls: calls.length, checks: 0, broken: 0, caught: 0, flagged: 0, falseAlarms: 0, unsure: 0, misses: [], alarms: [], unsures: [] };
  for (const call of calls) {
    if (!labels[call.id]) throw new Error('No labels for ' + call.id);
    for (const f of audit(call, RULEBOOK, read).findings) {
      const broken = labels[call.id].includes(f.rule), tag = `${call.id} · ${f.rule}: ${f.why} ${f.lines.map(i => '“' + call.turns[i].text + '”').join(' ')}`;
      r.checks++; if (broken) r.broken++;
      if (f.verdict === 'unsure') { r.unsure++; r.unsures.push(tag); }
      if (broken && f.verdict === 'fail') r.caught++;
      if (broken && f.verdict === 'unsure') r.flagged++;
      if (broken && f.verdict !== 'fail') r.misses.push(`${f.verdict} ${tag}`);
      if (!broken && f.verdict === 'fail') { r.falseAlarms++; r.alarms.push(tag); }
    }
  }
  return r;
}
if (process.argv[1]?.endsWith('legal.mjs')) console.log(await run(process.argv[2] || 'heldout', process.argv[3] !== 'phrases'));
