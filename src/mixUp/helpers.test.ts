import { describe, expect, it } from 'vitest';

import { stepsIn } from './drawing.js';
import { leavesOf } from './leaves.js';
import { shown } from './shown.js';
import type { SetUp } from './types.js';
import { usuallySaid, usualOf } from './usual.js';

describe('leavesOf', () => {
  it('gives every single value with its path', () =>
    expect(leavesOf({ llm: { model: 'm' }, memories: [{ 'id': 'n', 'a b': 1 }], off: null, none: undefined })).toEqual([['llm.model', '"m"'], ['memories[0].id', '"n"'], ['memories[0]["a b"]', '1'], ['off', 'null']]));
  it('does not fall over a file that is nested without end', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 50_000; i++) deep = { deep };
    expect(leavesOf({ model: 'm', deep })).toEqual([['model', '"m"']]);
  });
});

describe('stepsIn', () => {
  it('names the steps in the order of the drawing: what lies inside a step comes before the next one', () =>
    expect(stepsIn({ id: 'a', children: [{ id: 'b1' }, { id: 'b2', next: { id: 'b3' } }], next: { id: 'c', subflowStructure: { id: 'd', next: { name: 'e' } }, next: { id: 'f' } } })).toEqual(['a', 'b1', 'b2', 'b3', 'c', 'd', 'e', 'f']));
  it.each([undefined, null, 'x', []])('finds none in %j', (drawing) => expect(stepsIn(drawing)).toEqual([]));
  it('takes a long flowchart', () => {
    let long: unknown;
    for (let i = 0; i < 50_000; i++) long = { id: 's', next: long };
    expect(stepsIn(long)).toHaveLength(50_000);
  });
});

describe('shown', () => {
  it('leaves short values as they are', () => expect(shown('"old"', '"new"')).toEqual(['"old"', '"new"']));
  it('shows two long texts from just before the place where they part', () => {
    const [one, other] = shown(`${'a'.repeat(500)}ONE${'b'.repeat(500)}`, `${'a'.repeat(500)}TWO`);
    expect(one).toBe(`…${'a'.repeat(30)}ONE${'b'.repeat(47)}…`);
    expect(other).toBe(`…${'a'.repeat(30)}TWO`);
  });
  it('also when one of them only goes on longer', () => {
    const [one, other] = shown('a'.repeat(200), `${'a'.repeat(200)} and more`);
    expect(one).not.toBe(other);
    expect(other).toContain('and more');
  });
  it('does not tear a letter apart', () => expect(shown(`${'😀'.repeat(100)}1`, `${'😀'.repeat(100)}2`)).toEqual([`…${'😀'.repeat(30)}1`, `…${'😀'.repeat(30)}2`]));
});

describe('usualOf', () => {
  const file = (model: string, more: Record<string, string> = {}): SetUp => ({ start: new Map(Object.entries({ model, ...more })) });
  const model = { part: 'start', path: 'model' } as const;
  it('takes what more than half of the files say', () => expect(usuallySaid(usualOf([file('b'), file('a'), file('a')]), model)).toBe('a'));
  it('of two that are said equally often, the first', () => expect(usuallySaid(usualOf([file('b'), file('a'), file('a'), file('b')]), model)).toBe('b'));
  it('of two files that differ nobody can say which is the odd one, or whether it changes every time', () => expect(usualOf([file('b'), file('a')])).toMatchObject({ fields: [], varies: ['model'] }));
  it('does not compare what changes from file to file', () => {
    const usual = usualOf([file('a', { at: '1' }), file('a', { at: '2' }), file('a', { at: '3' })]);
    expect(usual.varies).toEqual(['at']);
    expect(usuallySaid(usual, { part: 'start', path: 'at' })).toBeUndefined();
  });
  it('knows a field that is not there from a part that nobody knows', () => {
    const usual = usualOf([file('a'), {}]);
    expect(usuallySaid(usual, { part: 'start', path: 'window' })).toBe('nothing');
    expect(usuallySaid(usual, { part: 'limit', path: 'maxIterations' })).toBeUndefined();
  });
  it('does not count what was hidden', () => expect(usualOf([file('"[REDACTED]"'), file('"[REDACTED]"'), file('a')]).fields).toEqual([{ ...model, value: 'a' }]));
});
