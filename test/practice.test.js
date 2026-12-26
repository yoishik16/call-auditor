// The full path with the real sentence model: practice calls have hand labels, and all of them have to hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../eval/legal.mjs';
import { reader } from './reader.mjs';

test('every planted break in the practice calls is found, with no false alarms', async () => {
  const r = await run('practice');
  assert.equal(r.caught, r.broken); assert.equal(r.falseAlarms, 0);
});
test('unseen-call results don’t slip below what the README reports', async () => {
  const r = await run('heldout');
  assert.ok(r.caught + r.flagged >= 11, `${r.caught} caught, ${r.flagged} flagged`);
  assert.ok(r.falseAlarms <= 9, `${r.falseAlarms} false alarms`);
});
test('the model puts a rewording closer than an unrelated line', async () => {
  const read = await reader(), calls = [{ turns: [{ who: 'agent', text: 'Which number is best to ring you on? The weather is nice.' }] }];
  await read.prepare(calls, []);
  await read.prepare([{ turns: [{ text: 'what is your phone number' }] }], []);
  const near = s => read.score(s, ['what is your phone number']);
  assert.ok(near('which number is best to ring you on') > 0.4 && near('the weather is nice') < 0.2);
});
