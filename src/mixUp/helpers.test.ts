import { describe, expect, it } from 'vitest';

import { stepsIn } from './drawing.js';
import { dates, goesWithTheQuestion } from './fields.js';
import { leavesOf } from './leaves.js';
import { masked } from './masked.js';
import { shown } from './shown.js';
import { straysIn } from './strays.js';
import { majorityOf, usualOf } from './usual.js';

describe('leavesOf', () => {
  it('gives every single value with its path', () =>
    expect(leavesOf({ llm: { model: 'm' }, memories: [{ 'id': 'n', 'a b': 1 }], off: null, none: undefined })).toEqual([['llm.model', '"m"'], ['memories[0].id', '"n"'], ['memories[0]["a b"]', '1'], ['off', 'null']]));
  it('does not fall over a file that is nested without end', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 50_000; i++) deep = { deep };
    expect(leavesOf({ model: 'm', deep })).toEqual([['model', '"m"']]);
  });
  it('goes as deep as any set-up does', () => expect(leavesOf({ a: { b: { c: { d: { e: { f: { g: 1 } } } } } } })).toEqual([['a.b.c.d.e.f.g', '1']]));
});

describe('stepsIn', () => {
  it('names the steps in the order of the drawing: what lies inside a step comes before the next one', () =>
    expect(stepsIn({ id: 'a', children: [{ id: 'b1' }, { id: 'b2', next: { id: 'b3' } }], next: { id: 'c', subflowStructure: { id: 'd', next: { name: 'e' } }, next: { id: 'f' } } })).toEqual(['a', 'b1', 'b2', 'b3', 'c', 'd', 'e', 'f']));
  it.each([undefined, null, 'x', []])('finds none in %j', (drawing) => expect(stepsIn(drawing)).toEqual([]));
  it('takes a long flowchart', () => {
    let long: unknown;
    for (let i = 0; i < 50_000; i++) long = { id: 's', next: long };
    expect(stepsIn(long)).toHaveLength(50_000);
    expect(stepsIn({ id: 's', children: Array.from({ length: 300_000 }, () => ({ id: 'c' })) })).toHaveLength(300_001);
  });
  it('does not fall over a damaged name', () => expect(stepsIn({ id: { toString: null }, name: 'a', next: { id: { toString: null }, next: { id: 7 } } })).toEqual(['a', 'a step without a name', 'a step without a name']));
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

describe('majorityOf and usualOf', () => {
  const list = (letters: string) => [...letters];
  it.each([['aab', 'a', 'a'], ['baa', 'a', 'a'], ['ab', undefined, undefined], ['abab', undefined, 'a'], ['baba', undefined, 'b'], ['aabbcc', undefined, undefined], ['abc', undefined, undefined], ['', undefined, undefined]])('of %s', (letters, most, usual) =>
    expect([majorityOf(list(letters)), usualOf(list(letters))]).toEqual([most, usual]));
});

describe('masked', () => {
  it.each([
    ['Today is Friday, 2 January 2027, 9:05 am.', 'Today is …, … … …, …:… ….', 'Friday 2 January 2027 9 05 am'],
    ['Since the 1st of Sept you may march on.', 'Since the … of … you may march on.', '1st Sept'],
    ['2027-01-02T10:20:30Z', '…-…-…T…:…:…Z', '2027 01 02T10 20 30'],
    ['Be kind.', 'Be kind.', ''],
  ])('%s', (text, rest, taken) => expect(masked(text)).toEqual({ text: rest, taken: taken.replace('02T10', '02 10') }));
});

describe('goesWithTheQuestion', () => {
  const pair = (mine: readonly (string | undefined)[], theirs: readonly (string | undefined)[]) => ({ part: 'start', path: 'x', mine, theirs }) as const;
  const asked = { mine: ['q', 'r'], theirs: ['r', 'q'] };
  it.each<[string, readonly (string | undefined)[], readonly (string | undefined)[], boolean]>([
    ['each question has a text of its own, the same in both', ['Q', 'R'], ['R', 'Q'], true],
    ['one of them has another one', ['Q', 'R'], ['R', 'S'], false],
    ['what is not known says nothing', ['Q', undefined], ['R', 'Q'], true],
    ['no question is known in both', ['Q', undefined], ['R', undefined], false],
    ['nothing is known at all', [undefined, undefined], [undefined, undefined], false],
  ])('%s', (_, mine, theirs, goes) => expect(goesWithTheQuestion(pair(mine, theirs), asked)).toBe(goes));
  it('not when the same question has two texts in one version', () => expect(goesWithTheQuestion(pair(['Q', 'S'], ['Q', 'Q']), { mine: ['q', 'q'], theirs: ['q', 'q'] })).toBe(false));
});

describe('straysIn', () => {
  const pair = (mine: string, theirs: string, path = 'x', part: 'start' | 'made with' = 'start') => ({ part, path, mine: [...mine].map((one) => (one === '?' ? undefined : one)), theirs: [...theirs] });
  const marks = (...pairs: readonly ReturnType<typeof pair>[]): string => straysIn(pairs, pairs[0]!.mine.length).map((one) => (one ? 'x' : '-')).join('');
  it.each([
    ['one old file', 'bbab', 'aaaa', '--x-'],
    ['half of them, whatever comes first', 'aabb', 'aaaa', 'xx--'],
    ['half of them, whatever comes first', 'bbaa', 'aaaa', '--xx'],
    ['a third kind beside them', 'bbbbbaaaac', 'aaaaa', '-----xxxx-'],
    ['more than half', 'aaaaaabbbb', 'aaaaaaaaaa', 'xxxxxx----'],
    ['both versions have half of them in the wrong place, and one has more', 'bbbaaa', 'aaab', '---xxx'],
    ['the other version is half mixed itself', 'bbba', 'aabb', '---x'],
    ['two files', 'ba', 'aa', '-x'],
    ['no file shared', 'bbccdd', 'aaaa', '------'],
    ['all alike', 'aaaa', 'aaaa', '----'],
    ['what varies in both varies by itself', 'aaab', 'aabaa', '----'],
    ['a file that does not know it', 'bb?a', 'aaaa', '---x'],
  ])('%s: %s beside %s', (_, mine, theirs, expected) => expect(marks(pair(mine, theirs))).toBe(expected));
  it('takes a file for one of the other version only when nothing in it speaks against that', () => {
    expect(marks(pair('bba', 'aaa'), pair('nnn', 'mmm', 'y'))).toBe('---');
    expect(marks(pair('bba', 'aaa'), pair('nnm', 'mmm', 'y'))).toBe('--x');
  });
  it('asks neither the day nor the version of AgentFootprint', () => {
    expect(marks(pair('bba', 'aaa', 'x', 'made with'))).toBe('---');
    expect(marks(pair('bba', 'aaa', dates))).toBe('---');
    expect(marks(pair('bba', 'aaa'), pair('222', '111', dates))).toBe('--x');
  });
});
