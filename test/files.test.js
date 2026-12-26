import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../src/parse.js';
import { findingsCsv, instructions } from '../src/export.js';
import { readRulebook } from '../src/store.js';
import { audit } from '../src/engine.js';
import { RULEBOOK } from '../src/rulebook.js';

const who = c => c.turns.map(t => t.who[0]).join('');
test('plain text, with several calls and timestamps', () => {
  const calls = parse('=== One\n[00:01] Agent: Hi\n[00:04] Caller: Hello\nthere\n=== Two\nAva: Hi\nCustomer: Yo', 'x.txt');
  assert.deepEqual(calls.map(c => c.id), ['One', 'Two']);
  assert.equal(calls[0].turns[1].text, 'Hello there');
  assert.equal(who(calls[1]), 'ac');
});
test('CSV with commas inside quotes', () => {
  const [a, b] = parse('call_id,speaker,text\n7,agent,"Hi, there"\n7,user,"Say ""hi"""\n8,agent,Hey\n8,user,Yo', 'x.csv');
  assert.equal(a.turns[0].text, 'Hi, there');
  assert.equal(a.turns[1].text, 'Say "hi"');
  assert.equal(b.id, '8');
});
test('JSON the way agent tools export it', () => {
  const [c] = parse(JSON.stringify([{ call_id: 'k1', transcript_object: [{ role: 'agent', content: 'Hi' }, { role: 'user', content: 'Hey' }] }]), 'x.json');
  assert.equal(c.id, 'k1'); assert.equal(who(c), 'ac');
  assert.equal(who(parse(JSON.stringify({ messages: [{ role: 'system', content: 'x' }, { role: 'assistant', content: 'Hi' }, { role: 'user', content: 'Hey' }] }), 'x.json')[0]), 'ac');
});
test('captions, and a note when the speaker was a guess', () => {
  const [c] = parse('WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\n<v Dana>Hi</v>\n\n2\n00:00:03.000 --> 00:00:04.000\n<v Lee>Hey</v>', 'x.vtt');
  assert.equal(who(c), 'ac'); assert.equal(c.guessed, true);
});
test('files that can’t be read say why', () => {
  assert.throws(() => parse('  ', 'x.txt'), /nothing in that file/);
  assert.throws(() => parse('just some words', 'x.txt'), /who is speaking/);
  assert.throws(() => parse('{"a": [', 'x.json'), /cut off/);
});
test('a transcript can’t plant a formula in the spreadsheet', () => {
  const calls = [{ id: '=HYPERLINK("http://x")', turns: [{ who: 'agent', text: 'Hi' }, { who: 'caller', text: 'Hi' }] }];
  const csv = findingsCsv(calls, calls.map(c => audit(c, RULEBOOK, null)), RULEBOOK);
  assert.ok(!/(^|\n|,)"?=/.test(csv));
  assert.equal(csv.split('\r\n').length, RULEBOOK.length + 1);
});
test('a rulebook survives being saved and opened, and a broken one is refused', () => {
  assert.equal(readRulebook(JSON.stringify(RULEBOOK)).length, RULEBOOK.length);
  assert.throws(() => readRulebook('[{"name":"x","type":"nope"}]'), /Rule 1/);
  assert.throws(() => readRulebook('hello'), /isn’t a rulebook/);
});
test('every starting rule says how to fix it', () => {
  assert.equal(new Set(RULEBOOK.map(r => r.id)).size, RULEBOOK.length);
  for (const r of RULEBOOK) assert.ok(r.fix, r.id);
  assert.match(instructions([{ rule: RULEBOOK[0] }]), /1\. In your first line/);
});
