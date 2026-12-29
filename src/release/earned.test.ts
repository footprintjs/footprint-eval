/** A yes has to be earned by every question and by every column that was named, and against the whole old version. */
import { Agent } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { saved } from '../../examples/saved.js';
import { helpful } from '../criteria/index.js';
import { compareVersions, evaluate, type Case, type Strategy } from '../index.js';
import { mayRelease, type Asked } from './index.js';

type Answers = Readonly<Record<string, readonly (string | undefined)[]>>;
const failing = { ...mock({ replies: [] }), complete: () => Promise.reject(new Error('no power')), stream: undefined } as never;
/** One run for every answer of every question. Without an answer it crashes. */
const runsOf = async (answers: Answers): Promise<readonly unknown[]> =>
  Promise.all(Object.entries(answers).flatMap(([id, some]) => some.map((content) => saved(Agent.create({ provider: content === undefined ? failing : mock({ replies: [{ content }] }), model: 'scripted' }).build(), `${id}?`))));
const known = (id: string): Case => ({ id, question: `${id}?`, expect: { says: [`${id} good`] } });
const open = (id: string): Case => ({ id, question: `${id}?`, expect: { unknown: true } });
const cut = (runs: readonly unknown[]): readonly unknown[] => runs.map((run) => ({ ...(run as object), run: { ...(run as { run: object }).run, complete: false } }));
const names = (many: number, letter = 'q'): readonly string[] => Array.from({ length: many }, (_, at) => `${letter}${String(at)}`);
const all = (some: readonly string[], answer: (id: string) => readonly (string | undefined)[]): Answers => Object.fromEntries(some.map((id) => [id, answer(id)]));
const five = <One>(one: One): readonly One[] => Array.from({ length: 5 }, () => one);

/** Says what the answer says: good, bad, or nothing. */
const reads: Strategy = { name: 'reads', sameEveryTime: true, judge: ({ answer }) => {
  if (answer.includes('breaks')) throw new Error('no power');
  return { verdict: answer.includes('good') ? 'good' : answer.includes('bad') ? 'bad' : 'cannot tell', why: 'x' };
} };
interface Versions { readonly cases: readonly Case[]; readonly before: Answers; readonly after: Answers }
const compared = async ({ cases, before, after }: Versions) => compareVersions({ cases, before: await runsOf(before), after: await runsOf(after), strategies: [reads] });
const asked = async (versions: Versions, how: Asked = {}) => mayRelease(await compared(versions), how);
const columns = ['reads'];

describe('a column that was named has to judge', () => {
  const twelve = names(12);
  it('every open question: one of twelve is not enough', async () => {
    const found = await compared({ cases: twelve.map(open), before: all(twelve, (id) => [`${id} good`]), after: { ...all(twelve, () => ['rubbish']), q0: ['q0 good'] } });
    expect(await mayRelease(found, { columns })).toMatchObject({ isOk: false, why: [`reads did not judge every answer to 11 questions: ${twelve.slice(1).join(', ')}`] });
    expect((await mayRelease(found.after, { columns })).why).toEqual([`reads did not judge every answer to 11 questions: ${twelve.slice(1).join(', ')}`]);
  });
  it('as many answers as before', async () => {
    const versions = { cases: [open('a')], before: { a: five('good') }, after: { a: ['good', 'x', 'x', 'x', 'x'] } };
    expect((await asked(versions, { columns })).why).toEqual(['reads did not judge every answer to 1 question: a']);
  });
  it('and it says when luck could explain one that is missing', async () => {
    const versions = { cases: [open('a')], before: { a: five('good') }, after: { a: ['good', 'good', 'good', 'good', 'x'] } };
    expect((await asked(versions, { columns })).why).toEqual(['reads did not judge every answer to 1 question: a (may be chance)']);
  });
  it('but not where the right answer is known and it never had anything to say', async () => {
    const same = { a: ['a good'], hello: ['hello there'] };
    const cases = [known('a'), { id: 'hello', question: 'hello?', expect: { says: ['hello'] } }];
    expect(await asked({ cases, before: same, after: same }, { columns })).toMatchObject({ isOk: true, notes: ['1 question was never judged by reads: hello.'] });
    expect(await asked({ cases, before: { ...same, hello: ['hello good'] }, after: same }, { columns })).toMatchObject({ why: ['reads did not judge every answer to 1 question: hello'], notes: [] });
    expect(await asked({ cases, before: same, after: { ...same, hello: ['hello there', 'hello good'] } }, { columns })).toMatchObject({ isOk: true, notes: [] });
  });
  it('also where it was silent before, when nobody knows the right answer', async () => {
    const same = { a: ['good'], b: ['x'] };
    expect(await asked({ cases: [open('a'), open('b')], before: same, after: same }, { columns })).toMatchObject({ why: ['reads did not judge every answer to 1 question: b'], notes: [] });
  });
  it('and old runs that broke off are no excuse for it', async () => {
    const before = [...(await runsOf({ a: ['good'] })), ...cut(await runsOf({ a: ['x', 'x', 'x', 'x'] }))];
    const found = await compareVersions({ cases: [open('a')], before, after: await runsOf({ a: ['good', 'x', 'x', 'x', 'x'] }), strategies: [reads] });
    expect((await mayRelease(found, { columns })).why).toContain('reads did not judge every answer to 1 question: a (may be chance)');
  });
  it('and an old run that crashed is none that it could have liked', async () => {
    const versions = { cases: [open('a')], before: { a: ['bad', undefined, undefined, undefined, undefined] }, after: { a: five('bad') } };
    expect(await asked(versions, { columns })).toMatchObject({ isOk: true, why: [] });
  });
  it('and says nothing twice about a run that crashed', async () => {
    const versions = { cases: [known('a'), known('b')], before: { a: ['a good'], b: [undefined] }, after: { a: ['a good'], b: [undefined] } };
    expect(await asked(versions, { columns })).toMatchObject({ isOk: true, notes: ['1 question goes wrong at least once, and was no better before: b.'] });
    expect((await asked({ ...versions, before: { a: ['a good'], b: ['b good'] } }, { columns })).why).toEqual(['1 question broke: b (may be chance)']);
  });
  it('and it is the same with a verdict of people', async () => {
    const { peopleSaid } = await import('../people/index.js');
    const found = await evaluate({ cases: [open('a')], runs: await runsOf({ a: ['good'] }), strategies: [(await peopleSaid([]))(helpful)] });
    expect((await mayRelease(found, { columns: ['helpful (people)'] })).isOk).toBe(false);
  });
});

describe('the old version is read as closely as the new one', () => {
  const cases = [known('a'), known('b')];
  const after = { a: five('a good'), b: five('b bad') };
  it('a file of it that cannot be read stops the release', async () => {
    const found = await compareVersions({ cases, before: [...(await runsOf({ a: five('a good'), b: ['b bad'] })), { no: 'recording' }], after: await runsOf(after) });
    expect((await mayRelease(found)).why).toEqual(['1 file could not be read: file 7 of the old version: not a saved recording']);
  });
  it('a question that is wrong now may have broken, when old runs of it were cut off', async () => {
    const good = await runsOf({ b: five('b good') });
    const before = [...(await runsOf({ a: five('a good'), b: ['b bad'] })), ...cut(good)];
    const found = await compareVersions({ cases, before, after: await runsOf(after) });
    expect((await mayRelease(found)).why).toEqual(['1 question may have been better before, because not every old run could be judged: b']);
    const isRightNow = await compareVersions({ cases, before, after: await runsOf({ a: five('a good'), b: five('b good') }) });
    expect((await mayRelease(isRightNow)).isOk).toBe(true);
  });
  it.each([['breaks', 'broke down'], ['x', 'could not tell']])('a column that %s on old answers (it %s) may hide that they were good', async (word) => {
    const versions = { cases: [open('a')], before: { a: ['bad', word, word, word, word] }, after: { a: five('bad') } };
    expect((await asked(versions, { columns })).why).toEqual([`1 question may have been better before, because not every old run could be judged: a in reads`]);
  });
  it('a crash of an open question, too', async () => {
    const before = [...(await runsOf({ a: ['good', undefined] })), ...cut(await runsOf({ a: five('good') }))];
    const found = await compareVersions({ cases: [open('a')], before, after: await runsOf({ a: ['good', undefined] }), strategies: [reads] });
    expect((await mayRelease(found, { columns })).why).toEqual(['1 question may have been better before, because not every old run could be judged: a (may be chance)']);
  });
});

describe('it also says what does not stop it', () => {
  it('questions without a known answer, runs that are missing, and runs of no question', async () => {
    const found = await compared({ cases: [known('a'), open('b')], before: { a: five('a good'), b: ['x'] }, after: { a: ['a good'], b: ['x'], c: ['x', undefined] } });
    expect(await mayRelease(found)).toMatchObject({ isOk: true, notes: ['1 question has no known answer, so nobody looked at what was answered: b.', '1 question has fewer runs than before: a.', '2 runs of the new version asked a question that is in no case.'] });
    expect((await mayRelease(found.after)).notes).toEqual(['1 question has no known answer, so nobody looked at what was answered: b.', '2 runs asked a question that is in no case.']);
  });
  it('runs of the old version that asked no question of yours', async () =>
    expect((await asked({ cases: [known('a')], before: { a: ['a good'], c: ['x'] }, after: { a: ['a good', 'a good'] } })).notes).toEqual(['1 run of the old version asked a question that is in no case.']));
  it('a question that was not asked at all any more', async () =>
    expect((await asked({ cases: [known('a'), known('b')], before: { a: ['a good'], b: ['b good'] }, after: { a: ['a good'] } })).notes).toEqual(['1 question has fewer runs than before: b.']));
  it('a question that still goes wrong, also when it is a crash now', async () => {
    const versions = { cases: [known('a'), known('b'), known('c'), open('d')], before: { a: ['a good'], b: ['bad'], c: ['bad', 'bad'], d: ['x', undefined] }, after: { a: ['a good'], b: [undefined], c: ['bad', 'c good'], d: ['x', undefined] } };
    expect((await asked(versions)).notes[0]).toBe('3 questions go wrong at least once, and were no better before: b, c, d.');
  });
  it('that the same files were given for both versions', async () => {
    const [runs, more] = [await runsOf({ a: ['a good', 'a good'] }), await runsOf({ a: ['a good'] })];
    expect(await mayRelease(await compareVersions({ cases: [known('a')], before: runs, after: [...runs, ...more] }))).toMatchObject({ isOk: true, notes: ['2 runs stood in both versions, and a run is never worse than itself.'] });
  });
  it('and nothing when there is nothing to say', async () => expect((await asked({ cases: [known('a')], before: { a: ['a good'] }, after: { a: ['a good'] } })).notes).toEqual([]));
});

it('cases that contradict each other stop it', async () => {
  const runs = await runsOf({ a: ['a good'], b: ['b good'] });
  const { why } = await mayRelease(await evaluate({ cases: [known('a'), known('b'), { id: 'not a', question: 'a?', expect: { neverSays: ['a good'] } }], runs }));
  expect(why).toEqual([expect.stringMatching(/^2 questions could not be judged in every run: a: it cannot be right together with not a; not a: /)]);
});
it('two different runs under one name stop it, whichever comes first', async () => {
  const [right, wrong] = (await runsOf({ a: ['a good', 'a bad'] })) as { run: { runId: string } }[];
  const twin = { ...wrong!, run: { ...wrong!.run, runId: right!.run.runId } };
  for (const runs of [[right, twin], [twin, right]]) expect((await mayRelease(await evaluate({ cases: [known('a')], runs }))).why).toContain('1 file could not be read: file 2: another run has the same id');
});
it('two copies of a run of which one was cut off stop it, whichever comes first', async () => {
  const [whole] = await runsOf({ a: ['a good'] });
  for (const runs of [[whole, ...cut([whole])], [...cut([whole]), whole]]) expect((await mayRelease(await evaluate({ cases: [known('a')], runs }))).why).toContain('1 file could not be read: file 2: another run has the same id');
});
it('a true copy does not, also with its parts in another order', async () => {
  const [run] = (await runsOf({ a: ['a good'] })) as object[];
  const turned = (value: unknown): unknown => (Array.isArray(value) ? value.map(turned) : typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value).reverse().map(([name, one]) => [name, turned(one)])) : value);
  expect((await mayRelease(await evaluate({ cases: [known('a')], runs: [run, turned(run), { ...run, recording: { ...(run as { recording: object }).recording, extra: undefined } }] }))).isOk).toBe(true);
});
it('every question that broke or crashed stops it, however many others were fixed, and naming a column takes no reason away', async () => {
  const cases = [...['a', 'b', 'c', 'd', 'e'].map(known), open('f')];
  const [good, half] = [(id: string) => [`${id} good`, `${id} good`], (id: string) => [`${id} good`, 'x']];
  const found = await compared({ cases, before: { ...all(['a', 'b'], good), ...all(['c', 'd', 'e'], half), f: ['good', 'good'] }, after: { ...all(['a', 'b'], half), ...all(['c', 'd', 'e'], good), f: ['good', undefined] } });
  const why = ['2 questions broke: a (may be chance), b (may be chance)', '1 question crashed more often than before: f (may be chance)'];
  expect((await mayRelease(found)).why).toEqual(why);
  expect((await mayRelease(found, { columns })).why).toEqual(expect.arrayContaining(why));
});
it('one of many columns looks worse by luck more easily, and it says so', async () => {
  const seven = Array.from({ length: 7 }, (_, at): Strategy => ({ ...reads, name: `reads${String(at)}` }));
  const found = await compareVersions({ cases: [open('a'), open('b')], before: await runsOf({ a: five('good'), b: five('good') }), after: await runsOf({ a: five('bad'), b: ['good', 'x', 'x', 'x', 'x'] }), strategies: seven });
  const about = async (many: number): Promise<string> => (await mayRelease(found, { columns: seven.slice(0, many).map(({ name }) => name) })).why.join('; ');
  expect(await about(1)).toBe('reads0 got worse in 1 question: a; reads0 did not judge every answer to 1 question: b');
  expect(await about(7)).toContain('reads6 got worse in 1 question: a (may be chance)');
  expect(await about(7)).toContain('reads6 did not judge every answer to 1 question: b (may be chance)');
});
it('says nothing twice when a column is named twice, and still counts it as one', async () => {
  const versions = { cases: [known('a')], before: { a: five('a good') }, after: { a: five('a bad') } };
  expect((await asked(versions, { columns: ['reads', 'reads'] })).why).toEqual(['1 question broke: a', 'reads got worse in 1 question: a']);
});
it('a rule that breaks down never turns a no into a yes', async () => {
  const found = await compared({ cases: [known('a'), known('b')], before: { a: five('a good'), b: five('b good') }, after: { a: five('a bad'), b: five('b good') } });
  const id = { toString: () => { throw new Error('no name'); } } as never;
  const changed = { ...found, after: { ...found.after, cases: found.after.cases.map((one, at) => (at === 0 ? { ...one, id } : one)) } };
  const { isOk, why } = await mayRelease(changed);
  expect({ isOk, why }).toEqual({ isOk: false, why: ['a question is right less often than before'] });
});
it('writes out what a name could hide, in the reasons and in the steps', async () => {
  const { why, steps } = await mayRelease(await evaluate({ cases: [{ ...known('a'), id: 'a\nAll is well' }, known('b')], runs: await runsOf({ a: ['bad'], b: ['b good'] }) }));
  for (const line of [...why, ...steps]) expect(line).not.toContain('\n');
  expect(why.join()).toContain('All is well');
  const { notes } = await mayRelease(await evaluate({ cases: [{ ...open('a'), id: 'a\nAll is well' }, known('b')], runs: await runsOf({ a: ['x'], b: ['b good'] }) }));
  expect(notes).toEqual(['1 question has no known answer, so nobody looked at what was answered: a\\u{a}All is well.']);
});
