import { describe, expect, it } from 'vitest';

import { asksIt, mayMeet, whyNotIt } from './asks.js';
import { conflictsOf, admitCases, type Case } from './index.js';

const turn = (question: string) => ({ question });
describe('is this what the case asks?', () => {
  it.each([
    [undefined, undefined, 'yes'],
    [undefined, [turn('a')], 'yes'],
    [undefined, [undefined], 'not known'],
    [[], [], 'yes'],
    [[], [turn('a')], 'no'],
    [[], undefined, 'not known'],
    [['a'], [], 'no'],
    [['a'], [turn('a')], 'yes'],
    [['a'], [turn('b')], 'no'],
    [['a', 'b'], [turn('b'), turn('a')], 'no'],
    [['a', 'b'], [undefined, turn('b')], 'not known'],
    // The missing turn cannot save what is surely another conversation.
    [['a', 'b'], [undefined, turn('c')], 'no'],
    [['a'], [undefined, undefined], 'no'],
  ])('after %j, and before it was %j: %s', (after, before, isIt) => expect(asksIt({ question: 'q', ...(after && { after }) }, { question: 'q', ...(before && { before }) })).toBe(isIt));
  it('never when the question is another one', () => expect(asksIt({ question: 'q' }, { question: 'q ' })).toBe('no'));
  it('says why not', () => {
    expect(whyNotIt({ after: ['a', 'b'] }, { question: 'q', before: [] })).toBe('a saved run asks this question, but before it was asked nothing, and not "a", then "b"');
    expect(whyNotIt({ after: ['a', 'b'] }, { question: 'q', before: [turn('a'), undefined] })).toContain('what was asked in turn 2 of this conversation');
    expect(whyNotIt({ after: [] }, { question: 'q' })).toBe('the recording does not say what was asked before');
  });
});

describe('cases that ask the same after different things', () => {
  const asks = (id: string, says: string, after?: readonly string[]): Case => ({ id, question: 'q', ...(after && { after }), expect: { says: [says], neverSays: [says === '5' ? '6' : '5'] } });
  it('do not contradict each other', () => {
    const all = [asks('x', '5', ['a']), asks('y', '6', ['b']), asks('z', '6', [])];
    expect(all.map((one) => conflictsOf(one, all))).toEqual([[], [], []]);
    expect(mayMeet(all[0]!, all[1]!)).toBe(false);
  });
  it('do when they ask it after the same', () => {
    const all = [asks('x', '5', ['a']), asks('y', '6', ['a'])];
    expect(all.map((one) => conflictsOf(one, all))).toEqual([['y'], ['x']]);
  });
  it('are held one by one against a case that takes any run', () => {
    const all = [asks('any', '5'), asks('x', '6', ['a']), asks('y', '5', ['b'])];
    expect(all.map((one) => conflictsOf(one, all))).toEqual([['x'], ['any'], []]);
  });
});

it.each([['a word'], [['']], [[5]]])('refuses %j as what was asked before', (after) => expect(() => admitCases([{ id: 'c', question: 'q', after: after as never, expect: { says: ['x'] } }])).toThrow('case "c": after is a list of the questions that were asked before'));
it('keeps a copy of it', () => {
  const after = ['a'];
  const [one] = admitCases([{ id: 'c', question: 'q', after, expect: { unknown: true } }]);
  after.push('b');
  expect(one!.after).toEqual(['a']);
});
