import { describe, expect, it } from 'vitest';

import { stepsIn } from './drawing.js';
import { datesIn, type Files } from './fields.js';
import { leavesOf } from './leaves.js';
import { masked } from './masked.js';
import { goesWithTheQuestion, pairsOf, type Pair } from './pairs.js';
import { sameOnlyFor, sameSetUpIn } from './same.js';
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

/** Files of one version, given what was asked and, for each field, what every file says. `?` is not known. */
const filesOf = (questions: string, fields: Readonly<Record<string, string>>, part: 'start' | 'first call' | 'made with' = 'start'): Files => ({
  setUps: [...questions].map((_, at) => ({ [part]: new Map(Object.entries(fields).flatMap(([path, said]) => (said[at] === '?' ? [] : [[path, said[at]!]]))) })),
  questions: [...questions], ids: [...questions].map(String), places: [...questions].map((_, at) => at),
});

describe('goesWithTheQuestion', () => {
  const said = (letters: string) => [...letters].map((one) => (one === '?' ? undefined : one));
  it.each([
    ['each question has a text of its own, the same in both', 'qr', 'QR', 'rq', 'RQ', true],
    ['one of them has another one now, and the other question has not', 'qr', 'QR', 'rq', 'RS', true],
    ['both have another one', 'qr', 'QR', 'qr', 'ST', true],
    ['one file is in the wrong place', 'qqqrrr', 'QQQRRR', 'qqqrrr', 'QQQRSS', true],
    ['the files of one question do not agree', 'qqrrss', 'QSRRTT', 'qqrrss', 'QQRRTT', false],
    ['both have the same other one', 'qr', 'QR', 'qr', 'SS', false],
    ['one of them has another one now, and the old one is still there for another question', 'qrs', 'QRR', 'qrs', 'QRS', false],
    ['one of them has now what another question had before', 'qrs', 'QRS', 'qrs', 'QRR', false],
    ['the old version says one thing to all', 'qrs', 'QQQ', 'qrs', 'QRR', false],
    ['the new version does', 'qrs', 'QRR', 'qrs', 'QQQ', false],
    ['only one question was asked in both, and that shows nothing', 'q', 'Q', 'qr', 'QR', false],
    ['two were, and a third one only now', 'qr', 'QR', 'qrs', 'QRS', true],
    ['both questions get the same', 'qr', 'AA', 'qr', 'AA', false],
    ['only one is known in both', 'qr', 'Q?', 'rq', 'RQ', false],
    ['nothing is known at all', 'qr', '??', 'qr', '??', false],
    ['the same question has two texts in one version', 'qqr', 'QSR', 'qr', 'QR', false],
    ['and in the other', 'qr', 'QR', 'qqr', 'QSR', false],
  ])('%s', (_, asked, mine, asks, theirs, goes) => expect(goesWithTheQuestion(said(mine), said(theirs), { mine: filesOf(asked, {}), theirs: filesOf(asks, {}) })).toBe(goes));
});

describe('pairsOf', () => {
  it('compares a model in all files at once', () =>
    expect(pairsOf(filesOf('qq', { x: 'ab' }), filesOf('q', { x: 'a' }))).toEqual({ pairs: [{ part: 'start', path: 'x', mine: { at: [0, 1], said: ['a', 'b'] }, theirs: { at: [0], said: ['a'] } }], settled: new Set(), again: [] }));
  const isSplit = (path: string, mine: readonly [string, string], theirs: readonly [string, string]) => pairsOf(filesOf(mine[0], { [path]: mine[1] }, 'first call'), filesOf(theirs[0], { [path]: theirs[1] }, 'first call')).pairs.some(({ question }) => question !== undefined);
  it('takes a system text for one for all as soon as one version has it so, for more than one question', () => {
    expect(isSplit('systemText', ['qr', 'aa'], ['qr', 'bc'])).toBe(false);
    expect(isSplit('systemText', ['qr', 'bc'], ['qr', 'aa'])).toBe(false);
    expect(isSplit('systemText', ['qr', 'a?'], ['qr', 'bc'])).toBe(true);
    expect(isSplit('systemText', ['qr', 'ab'], ['qr', 'cd'])).toBe(true);
    // A file that ended before the first call shows nothing.
    const ended = filesOf('qr', { systemText: 'a?' }, 'first call');
    expect(pairsOf({ ...ended, setUps: [ended.setUps[0]!, {}] }, filesOf('qr', { systemText: 'bc' }, 'first call')).pairs.map(({ question }) => question)).toEqual(['q', 'r']);
  });
  it('but not an instruction or a tool, which may be new for one question, and never splits a temperature', () => {
    for (const path of ['instructions and facts', 'tools.read']) expect(isSplit(path, ['qr', 'aa'], ['qr', 'ab'])).toBe(true);
    expect(isSplit('temperature', ['qr', 'aa'], ['qr', 'ab'])).toBe(false);
  });
  it('and a text question by question, also when only one version was asked it', () =>
    expect(pairsOf(filesOf('qrq', { systemText: 'aba' }, 'first call'), filesOf('q', { systemText: 'c' }, 'first call')).pairs.map(({ question, mine, theirs }) => [question, mine, theirs])).toEqual([['q', { at: [0, 2], said: ['a', 'a'] }, { at: [0], said: ['c'] }], ['r', { at: [1], said: ['b'] }, { at: [], said: [] }]]));
  it('and a model that only one version chooses by the question in both ways', () => {
    const again = (mine: readonly [string, string], theirs: readonly [string, string]) => pairsOf(filesOf(mine[0], { x: mine[1] }), filesOf(theirs[0], { x: theirs[1] })).again.map(({ question }) => question);
    expect(again(['qqrr', 'aabb'], ['qqrr', 'aaab'])).toEqual(['q', 'r']);
    expect(again(['qqrr', 'aaab'], ['qqrr', 'aabb'])).toEqual(['q', 'r']);
    // A file that ended too early says nothing against it.
    const ended = filesOf('qqrr', { x: 'aabb' });
    expect(pairsOf({ ...ended, setUps: [...ended.setUps.slice(0, 3), {}] }, filesOf('qqrr', { x: 'aaaa' })).again).toHaveLength(2);
    // One for all in both, or not the same every time.
    expect(pairsOf(filesOf('qqqrrr', { x: 'aabbba' }), filesOf('qqqrrr', { x: 'cccccc' })).again).toEqual([]);
    for (const said of ['aaaa', 'aaab', 'abab']) expect(again(['qqrr', said], ['qqrr', 'cccc'])).toEqual([]);
  });
  it('also a model that goes with the question in both', () => {
    const { pairs, settled } = pairsOf(filesOf('qr', { x: 'ab' }), filesOf('rq', { x: 'ba' }));
    expect([pairs.map(({ question }) => question), [...settled]]).toEqual([['q', 'r'], ['x']]);
  });
});

describe('sameSetUpIn and sameOnlyFor', () => {
  const look = (part: 'start' | 'first call', old: readonly [string, string], now: readonly [string, string]) => {
    const build = ([asked, x]: readonly [string, string]): Files => { const files = filesOf(asked, { [part === 'start' ? 'x' : 'systemText']: x }, part); return { ...files, setUps: files.setUps.map((one) => ({ ...one, limit: new Map([['maxIterations', '10']]) })) }; };
    const [mine, theirs] = [build(old), build(now)];
    const { pairs } = pairsOf(mine, theirs);
    return [sameSetUpIn(pairs, [mine, theirs])?.notCompared, sameOnlyFor(pairs, mine, theirs)];
  };
  it.each<[string, 'start' | 'first call', readonly [string, string], readonly [string, string], readonly string[] | undefined, readonly string[]]>([
    ['one text in all files', 'first call', ['qqr', 'aaa'], ['qrr', 'aaa'], [], []],
    ['each question its own', 'first call', ['qqr', 'aab'], ['qrr', 'abb'], [], []],
    ['another text for each question', 'first call', ['qqrr', 'aabb'], ['qqrr', 'ccdd'], undefined, []],
    ['another text for one of them', 'first call', ['qqrr', 'aabb'], ['qqrr', 'ccbb'], undefined, ['r']],
    ['one file with another text', 'first call', ['qqqrr', 'aaabb'], ['qqqrr', 'aacbb'], undefined, []],
    ['a text that changes from file to file', 'first call', ['qqq', 'abc'], ['qqq', 'def'], ['systemText'], []],
    ['a text that changes in one version only', 'first call', ['qqq', 'abc'], ['qqq', 'aaa'], undefined, []],
    ['a text that changes for one question', 'first call', ['qqrr', 'abcc'], ['qqrr', 'aacc'], undefined, []],
    ['a question that is new, with the text of all', 'first call', ['qq', 'aa'], ['qqr', 'aaa'], [], []],
    ['a question that is new, with a text of its own', 'first call', ['qq', 'aa'], ['qqr', 'aab'], ['systemText'], []],
    ['a question that is old, with a text of its own', 'first call', ['qqr', 'aab'], ['qq', 'aa'], ['systemText'], []],
    ['a model that is another one for a new question', 'start', ['qq', 'aa'], ['qqrr', 'aabb'], undefined, []],
    ['a model that changes both ways', 'start', ['qqrr', 'abab'], ['qqrr', 'baba'], undefined, []],
    ['another model', 'start', ['qqrr', 'aaaa'], ['qqrr', 'bbbb'], undefined, []],
    ['another model for one question', 'start', ['qqrr', 'aaaa'], ['qqrr', 'aabb'], undefined, ['q']],
  ])('%s', (_, part, old, now, notCompared, onlyFor) => expect(look(part, old, now)).toEqual([notCompared, onlyFor]));
  it.each([['aaa', []], ['aab', ['tools.read']]])('a tool at a question that only one version was asked: %s', (said, open) => {
    const [few, more] = [filesOf('qq', { 'tools.read': 'aa' }, 'first call'), filesOf('qqr', { 'tools.read': said }, 'first call')];
    for (const [mine, theirs] of [[few, more], [more, few]] as const) expect(sameSetUpIn(pairsOf(mine, theirs).pairs, [mine, theirs])).toEqual({ notCompared: open });
  });
  it('names what only one version knows', () => {
    const [mine, theirs] = [filesOf('qq', { x: 'aa', y: '??' }), { ...filesOf('qq', { x: 'aa' }), setUps: [0, 1].map(() => ({ 'start': new Map([['x', 'a']]), 'first call': new Map([['systemText', 't']]) })) }];
    expect(sameSetUpIn(pairsOf(mine, theirs).pairs, [mine, theirs])).toEqual({ notCompared: ['systemText'] });
  });
  it('a version number alone shows nothing', () => {
    const files = filesOf('q', { footprintjsVersion: 'a' }, 'made with');
    expect(sameSetUpIn(pairsOf(files, files).pairs, [files, files])).toBeUndefined();
  });
});

describe('straysIn', () => {
  const side = (letters: string) => ({ at: [...letters].map((_, at) => at), said: [...letters].map((one) => (one === '?' ? undefined : one)) });
  const pair = (mine: string, theirs: string, path = 'x', part: Pair['part'] = 'start'): Pair => ({ part, path, mine: side(mine), theirs: side(theirs) });
  const marks = (...pairs: readonly Pair[]): string => marksOf(pairs);
  const marksOf = (pairs: readonly Pair[], again: readonly Pair[] = []): string => straysIn({ pairs, again }, pairs[0]!.mine.at.length).map((one) => (one === undefined ? ' ' : one ? 'x' : '-')).join('');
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
    ['all alike', 'aaaa', 'aaaa', '    '],
    ['what varies in both varies by itself', 'aaab', 'aabaa', '    '],
    ['a file that does not know it', 'bb?a', 'aaaa', '-- x'],
  ])('%s: %s beside %s', (_, mine, theirs, expected) => expect(marks(pair(mine, theirs))).toBe(expected));
  it('takes a file for one of the other version only when nothing in it speaks against that', () => {
    expect(marks(pair('bba', 'aaa'), pair('nnn', 'mmm', 'y'))).toBe('---');
    expect(marks(pair('bba', 'aaa'), pair('nnm', 'mmm', 'y'))).toBe('--x');
    // In whatever order the fields come.
    expect(marks(pair('nnn', 'mmm', 'y'), pair('bba', 'aaa'))).toBe('---');
    // A text that the other version says too, now and then, speaks neither for it nor against it. Any other text speaks against it.
    expect(marks(pair('bbba', 'aaaa'), pair('nnnn', 'mmmn', 'systemText', 'first call'))).toBe('---x');
    expect(marks(pair('bbbaa', 'aaaaa'), pair('nnnpo', 'mmmmp', 'systemText', 'first call'))).toBe('---x-');
  });
  it('does not trust a text that is found both ways in both versions, as with the time of day', () => {
    expect(marks(pair('bbbaa', 'aaabb', 'systemText', 'first call'))).toBe('     ');
    expect(marks(pair('bbbaa', 'aaaaa', 'systemText', 'first call'))).toBe('---xx');
    expect(marks(pair('bbbaa', 'aaabb'))).toBe('---xx');
  });
  it('takes a file for one of the other version when one way of comparing a field finds it', () => {
    // All files say `a`, and only the files of one question show that the last one is in the wrong place.
    const [all, some] = [pair('aaaab', 'aaabb'), { ...pair('aab', 'bb'), mine: { at: [2, 3, 4], said: ['a', 'a', 'b'] } }];
    for (const both of [[all, some], [some, all]]) expect(marks(...both.map((one) => one))).toBe('  --x');
  });
  it('asks neither the day nor the version of AgentFootprint', () => {
    expect(marks(pair('bba', 'aaa', 'x', 'made with'))).toBe('   ');
    expect(marks(pair('bba', 'aaa', datesIn('systemText')))).toBe('   ');
    expect(marks(pair('bba', 'aaa'), pair('222', '111', datesIn('instructions and facts')))).toBe('--x');
  });
});
