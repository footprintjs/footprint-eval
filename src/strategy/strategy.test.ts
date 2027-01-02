import { describe, expect, it } from 'vitest';

import type { Case } from '../expectation/index.js';
import type { SavedRun } from '../recording/index.js';
import { admitStrategies, ask, InvalidStrategyError, lookAt, type Strategy } from './index.js';

const east: Case = { id: 'east', question: 'East?', expect: { says: ['38115'] } };
const run: SavedRun = { id: 'r1', question: 'East?', answer: 'It is 38115.', ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [], recording: { events: [{ type: 'a' }] } };
const look = lookAt(east, run);
const judge: Strategy['judge'] = () => ({ verdict: 'good', why: 'fine' });

describe('which strategies are refused', () => {
  it.each([
    ['no list', 'x', 'must be a list'],
    ['a hole in the list', Array(1), 'strategy 1 is not a strategy'],
    ['a bare function', [judge], 'strategy 1 is not a strategy'],
    ['no name', [{ name: ' ', judge }], 'needs a name'],
    ['no judge', [{ name: 'tone' }], '"tone" has no judge'],
    ['a misspelled word', [{ name: 'tone', judge, sameEverytime: true }], '"sameEverytime", which means nothing here'],
    ['a promise that is no yes or no', [{ name: 'tone', judge, sameEveryTime: 'yes' }], 'true or false'],
    ['a number that says not what it counts', [{ name: 'tone', judge, number: 3 }], 'number says what is counted'],
    ['a misspelled word about its number', [{ name: 'tone', judge, number: { units: 'x' } }], 'number has "units", which means nothing here'],
    ['an empty unit', [{ name: 'tone', judge, number: { unit: ' ' } }], 'the unit of its number is a text'],
    ['another way to be better', [{ name: 'tone', judge, number: { better: 'higher' } }], 'better is "more" or "less"'],
    ['two of one name', [{ name: 'tone', judge }, { name: 'Tone ', judge }], 'already a column called "Tone "'],
    ['the name of a built-in column', [{ name: 'Correctness', judge }], 'already a column called "Correctness"'],
  ])('%s', (_, given, message) => {
    expect(() => admitStrategies(given as never, 1)).toThrow(InvalidStrategyError);
    expect(() => admitStrategies(given as never, 1)).toThrow(message);
  });
  it.each([0, -1, 1.5, NaN, Infinity, '4'])('atOnce %s', (atOnce) => expect(() => admitStrategies([], atOnce as never)).toThrow('atOnce is a whole number'));

  it('not one that is an object of your own class, and it keeps its own fields', async () => {
    class Tone implements Strategy {
      readonly name = 'tone';
      readonly wanted = '38115';
      judge({ answer }: { answer: string }) { return { verdict: answer.includes(this.wanted) ? 'good' : 'bad', why: this.wanted } as const; }
    }
    const [own] = admitStrategies([new Tone()], 1);
    for (const one of [new Tone(), own!]) expect(await ask(one, look)).toEqual({ column: 'tone', verdict: 'good', word: 'good', why: '38115' });
  });

  it('none loses what it says about itself', () => {
    const judge = () => ({ verdict: 'good', why: 'so' }) as const;
    expect(admitStrategies([{ name: 'a', judge, sameEveryTime: true }, { name: 'b', judge, sameEveryTime: false }, { name: 'c', judge }], 1).map(({ sameEveryTime }) => sameEveryTime)).toEqual([true, false, undefined]);
  });
});

it('a strategy keeps what its number counts, as a copy', () => {
  const number = { unit: 'points', better: 'less' as const };
  const [own, plain] = admitStrategies([{ name: 'a', judge, number }, { name: 'b', judge, number: {} }], 1);
  expect([own!.number, plain!.number]).toEqual([number, {}]);
  expect(own!.number).not.toBe(number);
});

describe('what a strategy gives back', () => {
  const said = (given: unknown) => ask({ name: 'x', judge: () => given as never }, look);

  it.each(['good', 'bad', 'cannot tell'])('%s is taken as it is, and nothing else is kept', async (verdict) =>
    expect(await said(Promise.resolve({ verdict, why: 'so', score: 3 }))).toEqual({ column: 'x', verdict, word: verdict, why: 'so' }));

  it.each([0, -2.5, 1e9])('the number %d beside its verdict, which it does not change', async (number) => expect(await said({ verdict: 'bad', why: 'so', number })).toEqual({ column: 'x', verdict: 'bad', word: 'bad', why: 'so', number }));
  it.each([undefined, null, NaN, Infinity, '3', [3]])('%s is no number, and is not taken for 0', async (number) => expect(await said({ verdict: 'good', why: 'so', number })).toEqual({ column: 'x', verdict: 'good', word: 'good', why: 'so' }));
  it('a number alone is no verdict', async () => expect(await said({ number: 3 })).toMatchObject({ failed: true, why: expect.stringContaining('no verdict') as string }));

  it.each([undefined, null, 'good', true, {}, [], { verdict: 'Good', why: 'so' }, { verdict: 'pass' }])('%j is no verdict, and never counts as good', async (given) =>
    expect(await said(given)).toMatchObject({ verdict: 'cannot tell', failed: true, why: expect.stringContaining('no verdict') }));

  it.each([undefined, '', ' ', 7])('a verdict without a reason (%j) still counts, and says so', async (why) => expect(await said({ verdict: 'bad', why })).toMatchObject({ verdict: 'bad', why: 'the strategy gave no reason' }));

  it.each([
    [new Error('no key'), 'no key'], ['just text', 'just text'], [{ message: 'like an error' }, 'like an error'],
    [undefined, 'no reason'], [null, 'no reason'], [Object.create(null), 'no reason'], [new Error(''), 'no reason'],
  ])('a crash stays in its column: %s', async (thrown, reason) => {
    const crashed = { column: 'x', verdict: 'cannot tell', word: 'cannot tell', failed: true, why: expect.stringContaining(reason) };
    expect(await ask({ name: 'x', judge: () => { throw thrown; } }, look)).toEqual(crashed);
    expect(await ask({ name: 'x', judge: () => Promise.reject(thrown) }, look)).toEqual(crashed);
  });
});

describe('something that breaks only when it is read', () => {
  const trap = (key: string, rest: object = {}) => Object.defineProperty({ ...rest }, key, { enumerable: true, get() { throw new Error('read too early'); } });
  const revoked = () => { const { proxy, revoke } = Proxy.revocable({}, {}); revoke(); return proxy; };
  it.each<[string, () => unknown]>([
    ['a verdict', () => trap('verdict', { why: 'so' })], ['a reason', () => trap('why', { verdict: 'good' })],
    ['a thrown message', () => { throw trap('message'); }], ['a thrown thing', () => { throw revoked(); }],
    ['a broken promise', () => Promise.reject(revoked())], ['the whole answer', () => revoked()],
  ])('%s stays in its column too', async (_, judging) => expect(await ask({ name: 'x', judge: judging as never }, look)).toMatchObject({ column: 'x', verdict: 'cannot tell', failed: true }));
});

describe('what a strategy sees', () => {
  it('is the question, the answer and the run', () => expect({ ...look }).toEqual({ caseId: 'east', runId: 'r1', question: 'East?', answer: 'It is 38115.', expect: { says: ['38115'] }, recording: { events: [{ type: 'a' }] } }));

  it('is a copy, and the same one while it looks', () => {
    const mine = lookAt(east, run);
    (mine.recording.events as unknown[]).push('spoiled');
    (mine.expect.says as unknown[]).push('spoiled');
    expect(mine.recording.events).toHaveLength(2);
    expect([run.recording.events, east.expect.says]).toEqual([[{ type: 'a' }], ['38115']]);
  });

  it('is also what was said before, as a copy, and nothing of it when a turn is missing', () => {
    const before = [{ question: 'North?', answer: 'It is 41250.' }];
    const mine = lookAt(east, { ...run, before });
    expect(mine.before).toEqual(before);
    (mine.before![0] as { answer: string }).answer = 'spoiled';
    expect(before[0]!.answer).toBe('It is 41250.');
    for (const some of [[], [...before, undefined]]) expect(lookAt(east, { ...run, before: some })).not.toHaveProperty('before');
  });

  it('costs no copy of the recording when only the answer is read', () => {
    const cannotBeCopied = lookAt(east, { ...run, recording: { events: [], snapshot: () => undefined } });
    expect(cannotBeCopied.answer).toBe('It is 38115.');
    expect(() => cannotBeCopied.recording).toThrow();
  });
});
