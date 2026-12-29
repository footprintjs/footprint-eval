import { describe, expect, it } from 'vitest';

import { byQuestion, leftTheUsual } from './unusual.js';

/** The runs of one question, by the way each took. */
const group = (...ways: readonly string[]) => ways.map((way, at) => ({ run: `${way}${String(at)}`, way, crashed: false }));

it('puts runs with the same question together, word for word', () => {
  const [one, two, other] = [{ question: 'q', id: 1 }, { question: 'q', id: 2 }, { question: 'q ', id: 3 }];
  expect(byQuestion([one, other, two])).toEqual([[one, two], [other]]);
});
it('tells the same words apart by what was asked before, and leaves a run alone when nobody knows that', () => {
  const after = (id: number, ...before: readonly (string | undefined)[]) => ({ question: 'And West?', id, before: before.map((question) => (question === undefined ? undefined : { question })) });
  const [east, stock, eastToo, lost, lostToo, half] = [after(1, 'East?'), after(2, 'Stock?'), after(3, 'East?'), after(4, undefined), after(5, undefined), after(6, 'East?', undefined)];
  expect(byQuestion([east, stock, lost, eastToo, lostToo, half])).toEqual([[east, eastToo], [stock], [lost], [lostToo], [half]]);
});

describe('runs that left the usual way', () => {
  it('are those that did not do what more than half of them did', () => {
    expect(leftTheUsual([group('a', 'b', 'a')])).toEqual({ questions: { asked: 1, withUsualWay: 1 }, unusual: [{ run: 'b1', way: 'b', crashed: false, usual: 'a', wentUsual: 2, of: 3 }] });
  });
  it.each([['half is not more than half', group('a', 'b')], ['the most frequent way is not enough', group('a', 'a', 'b', 'c')], ['one run alone has no usual way', group('a')]])('do not exist: %s', (_, taken) =>
    expect(leftTheUsual([taken])).toEqual({ questions: { asked: 1, withUsualWay: 0 }, unusual: [] }));
  it('are held only against their own question, and come sorted', () => {
    expect(leftTheUsual([group('z', 'y', 'z'), group('a'), group('d', 'd', 'c')])).toMatchObject({ questions: { asked: 3, withUsualWay: 2 }, unusual: [{ run: 'c2', usual: 'd' }, { run: 'y1', usual: 'z' }] });
  });
});
