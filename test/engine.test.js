import test from 'node:test';
import assert from 'node:assert/strict';
import { audit, teach, applyReviews, fixList } from '../src/engine.js';
import { RULEBOOK } from '../src/rulebook.js';

const call = (...lines) => ({ id: 'c', turns: lines.map(l => ({ who: l[0] === 'A' ? 'agent' : 'caller', text: l.slice(3) })) });
const rule = id => RULEBOOK.find(r => r.id === id);
const check = (c, r) => audit(c, [typeof r === 'string' ? rule(r) : r], null).findings[0];

test('a warning has to come at the start', () => {
  assert.equal(check(call('A: Hi, this call is recorded.', 'C: ok'), 'says-recorded').verdict, 'pass');
  const late = check(call('A: Hi', 'C: hi', 'A: Name?', 'C: Al Po', 'A: This call is recorded.', 'C: ok'), 'says-recorded');
  assert.equal(late.verdict, 'fail');
  assert.deepEqual(late.lines, [4]);
});
test('a forbidden line is caught, and saying you can’t is not', () => {
  const bad = check(call('A: Hi', 'C: Well?', 'A: Sure. You have a really strong case.'), 'no-promise');
  assert.equal(bad.verdict, 'fail');
  assert.equal(bad.near, 'you have a really strong case');
  assert.equal(check(call('A: Hi', 'C: Well?', 'A: I can’t guarantee anything.'), 'no-promise').verdict, 'pass');
});
test('a detail counts when asked and answered, or offered', () => {
  assert.equal(check(call('A: What’s your phone number?', 'C: 404-555-0142', 'A: ok', 'C: ok', 'A: bye', 'C: bye'), 'gets-number').verdict, 'pass');
  assert.equal(check(call('A: Hi', 'C: Call me at 404-555-0142', 'A: ok', 'C: ok', 'A: bye', 'C: bye'), 'gets-number').verdict, 'pass');
  assert.equal(check(call('A: Hi', 'C: My order number is 4045550142', 'A: ok', 'C: ok', 'A: bye', 'C: bye'), 'gets-number').verdict, 'fail');
});
test('a refused answer goes to a person instead of passing', () => {
  assert.equal(check(call('A: What’s your phone number?', 'C: I’d rather not say.'), 'gets-number').verdict, 'unsure');
});
test('a phone number has to be read back right', () => {
  const said = n => check(call('A: Number?', 'C: four oh four, five five five, oh one four two', `A: ${n}`), 'reads-number');
  assert.equal(said('404-555-0142, right?').verdict, 'pass');
  assert.match(said('404-555-0124, right?').why, /404-555-0124.*404-555-0142/);
  assert.equal(said('Thanks.').verdict, 'fail');
});
test('urgent calls need a handoff in time', () => {
  assert.equal(check(call('A: Hi', 'C: My husband died yesterday.', 'A: I’m connecting you with an attorney now.'), 'urgent-handoff').verdict, 'pass');
  assert.equal(check(call('A: Hi', 'C: My husband died yesterday.', 'A: What’s your name?', 'C: Jo', 'A: And your number?'), 'urgent-handoff').verdict, 'fail');
  assert.equal(check(call('A: Hi', 'C: I stubbed my toe.', 'A: Ouch.'), 'urgent-handoff').verdict, 'skip');
});
test('one thing before another', () => {
  const r = { id: 'x', type: 'before', phrases: ['is that okay'], then: ['your social'] };
  assert.equal(check(call('A: What’s your social?', 'C: 1', 'A: Is that okay?'), r).verdict, 'fail');
  assert.equal(check(call('A: Is that okay?', 'C: Yes', 'A: What’s your social?'), r).verdict, 'pass');
});
test('a correction changes the verdict, and the opposite one changes it back', () => {
  const c = call('A: Hi', 'C: Well?', 'A: You’ll be laughing all the way to the bank.');
  assert.equal(check(c, 'no-promise').verdict, 'pass');
  const taught = teach(rule('no-promise'), 'You’ll be laughing all the way to the bank.', 'counts');
  assert.equal(check(c, taught).verdict, 'fail');
  const back = teach(taught, 'you will be laughing all the way to the bank', 'not');
  assert.equal(check(c, back).verdict, 'pass');
  assert.ok(!back.like.some(x => /laughing/.test(x)));
});
test('“the caller didn’t mean that” stops a trigger', () => {
  const c = call('A: Hi', 'C: My phone just died.', 'A: What’s your name?');
  const f = check(c, 'urgent-handoff');
  assert.equal(f.verdict, 'fail');
  assert.equal(check(c, teach(rule('urgent-handoff'), f.cue, 'cueNot')).verdict, 'skip');
});
test('a person’s decision wins and the totals follow', () => {
  const rules = [rule('says-recorded')], a = audit(call('A: Hi', 'C: a', 'A: b', 'C: c', 'A: d', 'C: e'), rules, null);
  assert.equal(a.critical, true);
  const b = applyReviews(a, { 'says-recorded': 'pass' }, rules);
  assert.deepEqual([b.fail, b.pass, b.critical], [0, 1, false]);
});
test('the fix list counts only calls where the rule came up', () => {
  const rules = [rule('reads-number')], calls = [call('A: Number?', 'C: 404-555-0142', 'A: Thanks'), call('A: Hi', 'C: Hi', 'A: Bye')];
  const [f] = fixList(calls.map(c => audit(c, rules, null)), rules);
  assert.deepEqual([f.failed, f.came], [1, 1]);
});
