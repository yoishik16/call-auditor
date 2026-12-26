// Scores the "gets a detail" rules on real conversations between people.
// Data: ABCD (Chen et al., 2021, MIT licence), 1,004 test chats typed by human agents and customers.
// Truth comes from the dataset's customer record, not from our rules: did the customer's own words contain their real email, phone, zip...?
// Usage: node eval/abcd.mjs path/to/abcd_v1.1.json.gz [dev|test] [--show rule]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { audit } from '../src/engine.js';
import { digits } from '../src/text.js';
const [file, split = 'test', , show] = process.argv.slice(2);
if (!file) { console.log('Download https://github.com/asappresearch/abcd/raw/master/data/abcd_v1.1.json.gz and pass its path.'); process.exit(1); }
const chats = JSON.parse(gunzipSync(readFileSync(file)))[split];
const rules = JSON.parse(readFileSync(new URL('./retail-rulebook.json', import.meta.url)));
const said = {
  name: (p, t) => t.toLowerCase().includes(p.customer_name), email: (p, t) => t.toLowerCase().includes(p.email),
  phone: (p, t) => digits(t).includes(p.phone.replace(/\D/g, '')),
};
const score = Object.fromEntries(rules.map(r => [r.id, { given: 0, found: 0, notGiven: 0, falseFound: 0, blamed: 0 }]));
for (const chat of chats) {
  const turns = chat.original.filter(([w]) => w !== 'action').map(([w, text]) => ({ who: w === 'agent' ? 'agent' : 'caller', text }));
  const mine = turns.filter(t => t.who === 'caller').map(t => t.text), p = { ...chat.scenario.personal, ...chat.scenario.order };
  for (const f of audit({ id: chat.convo_id, turns }, rules).findings) {
    const s = score[f.rule], value = { name: p.customer_name, zip: p.zip_code }[f.rule] ?? p[f.rule];
    if (!value) continue;
    const truth = f.rule === 'zip' ? mine.some(t => t.includes(value)) : mine.some(t => said[f.rule](p, t));
    truth ? s.given++ : s.notGiven++;
    if (truth && f.verdict === 'pass') s.found++;
    if (truth && f.verdict === 'fail') s.blamed++;
    if (!truth && f.verdict === 'pass') s.falseFound++;
    if (show === f.rule && truth !== (f.verdict === 'pass')) console.log(chat.convo_id, value, truth, f.verdict, f.lines.map(i => `${turns[i].who}: ${turns[i].text}`));
  }
}
const all = { given: 0, found: 0, notGiven: 0, falseFound: 0, blamed: 0 };
for (const s of Object.values(score)) for (const k in all) all[k] += s[k];
console.log(`${split}: ${chats.length} chats`);
console.table({ ...score, all });
