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

describe('what a strategy gives back', () => {
  const said = (given: unknown) => ask({ name: 'x', judge: () => given as never }, look);

  it.each(['good', 'bad', 'cannot tell'])('%s is taken as it is, and nothing else is kept', async (verdict) =>
    expect(await said(Promise.resolve({ verdict, why: 'so', score: 3 }))).toEqual({ column: 'x', verdict, word: verdict, why: 'so' }));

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
