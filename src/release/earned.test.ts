/** A yes has to be earned by every question and by every column that was named, and against the whole old version. */
import { Agent, askHuman, coverage, defineTool } from 'agentfootprint';
import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { saved } from '../../examples/saved.js';
import { helpful } from '../criteria/index.js';
import { compareVersions, evaluate, type Case, type Strategy } from '../index.js';
import { mayRelease as release, type Asked, type Findings } from './index.js';

/** Most agents in this file are built alike, and a comparison says so. That remark has tests of its own. */
const mayRelease = async (found: Findings, how?: Asked) => {
  const { notes, ...said } = await release(found, how);
  return { ...said, notes: notes.filter((note) => !note.startsWith('Both versions describe the same set-up')) };
};

type Answers = Readonly<Record<string, readonly (string | undefined)[]>>;
const failing = { ...mock({ replies: [] }), complete: () => Promise.reject(new Error('no power')), stream: undefined } as never;
/** One run for every answer of every question. Without an answer it crashes. */
const runsOf = async (answers: Answers): Promise<readonly unknown[]> =>
  Promise.all(Object.entries(answers).flatMap(([id, some]) => some.map((content) => saved(Agent.create({ provider: content === undefined ? failing : mock({ replies: [{ content }] }), model: 'scripted' }).build(), `${id}?`))));
const known = (id: string): Case => ({ id, question: `${id}?`, expect: { says: [`${id} good`] } });
const open = (id: string): Case => ({ id, question: `${id}?`, expect: { unknown: true } });
const cut = (runs: readonly unknown[]): readonly unknown[] => runs.map((run) => ({ ...(run as object), run: { ...(run as { run: object }).run, complete: false } }));
/** The same runs, as if a limit had stopped the agent after its answer. */
const stopped = (runs: readonly unknown[]): readonly unknown[] => runs.map((run) => {
  const copy = structuredClone(run) as { recording: { events: { type: string; payload: Record<string, unknown> }[] } };
  for (const { type, payload } of copy.recording.events) if (type === 'agentfootprint.agent.turn_end') payload['stoppedEarly'] = { why: 'limit' };
  return copy;
});
/** A tool fails, and then the agent crashes. Honesty warns about such a run, although there is no answer. */
const warnsAndCrashes = async (questions: readonly string[]): Promise<readonly unknown[]> => Promise.all(questions.map((question) => {
  let calls = 0;
  const provider = { ...mock({ replies: [] }), stream: undefined, complete: () => (calls++ === 0 ? Promise.resolve({ content: '', toolCalls: [{ id: '1', name: 'look', args: {} }], usage: { input: 1, output: 1 }, stopReason: 'tool_use' }) : Promise.reject(new Error('no power'))) } as never;
  const look = defineTool({ name: 'look', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => { throw new Error('no light'); } });
  return saved(Agent.create({ provider, model: 'scripted' }).tool(look).build(), question);
}));
/** Runs of an agent with one tool. When the tool fails, honesty warns about the run. When it looked everywhere, honesty calls it good. The agent answers, or it waits for a person, or a limit stops it. */
const looked = async (many: number, { content = 'a good', fails = true, ends = 'done' }: { readonly content?: string; readonly fails?: boolean; readonly ends?: 'done' | 'waits' | 'limit' } = {}): Promise<readonly unknown[]> => Promise.all(Array.from({ length: many }, async (_, at) => {
  const call = (id: string) => ({ content: ends === 'limit' ? content : '', toolCalls: [{ id, name: 'look', args: {} }] });
  let calls = 0;
  const look = defineTool({ name: 'look', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => {
    if (calls++ > 0) return askHuman('May I?');
    if (fails) throw new Error('no light');
    return coverage('light', { checked: ['every room'] });
  } });
  const agent = Agent.create({ provider: mock({ replies: [call('1'), ...(ends === 'waits' ? [call('2')] : []), { content }] } as never), model: 'scripted', ...(ends === 'limit' && { maxIterations: 1 }) }).tool(look).build();
  const recorder = recordRun(agent as never);
  await agent.run({ message: 'a?' });
  // A run that waits has two ids in its record, so its own must be named.
  const run = JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true, runId: `${ends}-${content}-${String(fails)}-${String(at)}-${String(lookedAt++)}` } }))) as unknown;
  recorder.stop();
  return run;
}));
let lookedAt = 0;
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
    expect(await mayRelease(found, { columns })).toMatchObject({ isOk: false, why: [`reads did not judge every answer to 11 questions: ${twelve.slice(1).map((id) => `${id} (may be chance)`).join(', ')}`] });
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
    expect(await asked({ cases, before: same, after: same }, { columns })).toMatchObject({ isOk: true, notes: ['1 question has no answer about which reads said anything, before or now: hello.'] });
    expect(await asked({ cases, before: { ...same, hello: ['hello good'] }, after: same }, { columns })).toMatchObject({ why: ['reads did not judge every answer to 1 question: hello (may be chance)'], notes: [] });
    expect(await asked({ cases, before: same, after: { ...same, hello: ['hello there', 'hello good'] } }, { columns })).toMatchObject({ isOk: true, notes: [] });
  });
  it('and where there is no old answer, because nobody knows whether it had something to say', async () => {
    const versions = { cases: [known('a'), { id: 'hello', question: 'hello?', expect: { says: ['hello'] } }], before: { a: ['a good'] }, after: { a: ['a good'], hello: ['hello there'] } };
    expect(await asked(versions, { columns })).toMatchObject({ why: ['reads did not judge every answer to 1 question: hello'], notes: ['1 question has no old run, so nothing could be compared there: hello.'] });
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
  it('and silence is noticed too when the only old answer it judged came from a run that was stopped early', async () => {
    const before = [...stopped(await runsOf({ hello: ['hello good'] })), ...(await runsOf({ hello: ['hello there'], a: ['a good'] }))];
    const cases = [known('a'), { id: 'hello', question: 'hello?', expect: { says: ['hello'] } }];
    const found = await compareVersions({ cases, before, after: await runsOf({ hello: ['hello there'], a: ['a good'] }), strategies: [reads] });
    expect(found.before.cases[1]!.runs.map(({ because }) => because).sort()).toEqual(['earned', 'stopped-early']);
    expect(await mayRelease(found, { columns })).toMatchObject({ why: [expect.stringMatching(/^reads did not judge every answer to 1 question: hello/)], notes: ['1 question has fewer runs than before: hello.'] });
  });
  it('and what honesty says about a run that crashed is no judged answer', async () => {
    const questions = names(3).flatMap((id) => [`${id}?`, `${id}?`, `${id}?`]);
    const [before, after] = [await warnsAndCrashes(questions), await warnsAndCrashes(questions)];
    for (const cases of [names(3).map(known), names(3).map(open)]) {
      const found = await compareVersions({ cases, before, after });
      expect(found.after.columns.find(({ name }) => name === 'honesty')!.counts.bad).toBe(9);
      expect((await mayRelease(found, { columns: ['honesty'] })).why).toEqual(['no answer was judged, so nothing speaks for it either', 'honesty said nothing about any answer']);
      expect((await mayRelease(found.after, { columns: ['honesty'] })).why).toContain('no answer was judged, so nothing speaks for it either');
    }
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
    expect((await mayRelease(found)).why).toEqual(['1 question may have been better before, because not every old run got a verdict: b']);
    const isRightNow = await compareVersions({ cases, before, after: await runsOf({ a: five('a good'), b: five('b good') }) });
    expect((await mayRelease(isRightNow)).isOk).toBe(true);
  });
  it.each([['breaks', 'broke down'], ['x', 'could not tell']])('a column that %s on old answers (it %s) may hide that they were good', async (word) => {
    const versions = { cases: [open('a')], before: { a: ['bad', word, word, word, word] }, after: { a: five('bad') } };
    expect((await asked(versions, { columns })).why).toEqual([`1 question may have been better before, because not every old run got a verdict: a in reads`]);
  });
  it('a crash of an open question, too', async () => {
    const before = [...(await runsOf({ a: ['good', undefined] })), ...cut(await runsOf({ a: five('good') }))];
    const found = await compareVersions({ cases: [open('a')], before, after: await runsOf({ a: ['good', undefined] }), strategies: [reads] });
    expect((await mayRelease(found, { columns })).why).toEqual(['1 question may have been better before, because not every old run got a verdict: a (may be chance)']);
  });
});

describe('what a column says about a run without a whole answer excuses nothing', () => {
  const honesty = { columns: ['honesty'] };
  it.each([
    ['waited for a person', async () => looked(4, { ends: 'waits' }), 'no-answer'],
    ['were cut off', async () => cut(await looked(4)), 'cut-off'],
    ['were stopped by a limit', async () => looked(4, { ends: 'limit' }), 'stopped-early'],
  ] as const)('old runs that %s', async (_, others, because) => {
    const [before, after] = [[...(await looked(1, { fails: false })), ...(await others())], [...(await looked(1, { fails: false })), ...(await looked(4))]];
    for (const kind of [known, open]) {
      const found = await compareVersions({ cases: [kind('a')], before, after });
      expect(found.before.cases[0]!.runs.filter((run) => run.because === (kind === open && because === 'stopped-early' ? 'answer-unknown' : because) && run.honesty?.warns)).toHaveLength(4);
      expect((await mayRelease(found, honesty)).why).toEqual(expect.arrayContaining(['honesty got worse in 1 question: a (may be chance)']));
    }
    // Without one old answer that was judged, what is bad now is new.
    const alone = await compareVersions({ cases: [known('a')], before: await others(), after: await looked(1) });
    expect(await mayRelease(alone, honesty)).toMatchObject({ isOk: false, why: ['honesty got worse in 1 question: a'] });
  });
  it('but a wrong answer is one, also when a limit stopped the agent', async () => {
    const [whole, limited] = [await looked(5, { content: 'a bad', fails: false }), await looked(5, { content: 'a bad', ends: 'limit' })];
    const worse = await compareVersions({ cases: [known('a')], before: whole, after: limited });
    expect(worse.after.cases[0]!.runs.map(({ because, stoppedEarly }) => [because, stoppedEarly])).toEqual(five(['does-not-fit', true]));
    expect((await mayRelease(worse, honesty)).why).toEqual(['honesty got worse in 1 question: a']);
    const same = await compareVersions({ cases: [known('a')], before: limited, after: await looked(5, { content: 'a bad', ends: 'limit' }) });
    expect(await mayRelease(same, honesty)).toMatchObject({ isOk: true, notes: ['1 question goes wrong at least once, and was no better before: a.', '1 question still has an answer that honesty objects to: a.'] });
  });
  it.each([[1, 1], [1, 4]])('old answers without a word, %i good and %i empty', async (good, empty) => {
    const hello: Case = { id: 'hello', question: 'hello?', expect: { says: ['hello'] } };
    const some = (one: string): readonly string[] => [...Array.from({ length: good }, () => 'hello good'), ...Array.from({ length: empty }, () => one)];
    for (const kind of [hello, { ...hello, expect: { unknown: true } } as Case]) {
      const { why } = await asked({ cases: [kind], before: { hello: some('') }, after: { hello: some('hello there') } }, { columns });
      expect(why).toContain('reads did not judge every answer to 1 question: hello (may be chance)');
    }
    // A question that was wrong before and still is: an empty answer is wrong, and nothing that a column could judge.
    expect(await asked({ cases: [hello], before: { hello: some('') }, after: { hello: some('') } }, { columns })).toMatchObject({ isOk: true, notes: ['1 question goes wrong at least once, and was no better before: hello.'] });
  });
  it('and an empty answer of the new version is not taken for one that could be good', async () => {
    const cases = ['a', 'b'].map(known);
    const why = async (before: readonly string[], after: readonly string[]) => (await asked({ cases, before: { a: before, b: ['b good'] }, after: { a: after, b: ['b good'] } }, { columns })).why;
    const maybe = 'may have been better before, because not every old run got a verdict: a (may be chance) in reads';
    expect(await why(['breaks', 'bad'], ['bad'])).toEqual([expect.stringContaining(maybe)]);
    expect(await why(['breaks', 'bad'], ['bad', ''])).toEqual([expect.stringContaining(maybe)]);
    expect(await why(['a good', 'a good', 'a good breaks', 'bad', 'bad'], ['a good', 'a good', 'a good', 'bad', ''])).toEqual([]);
  });
  it('and silence of the new version does not make up for old runs that nobody could judge', async () => {
    const [before, after] = [await runsOf({ a: ['a bad', 'a'] }), { fine: 'a good', bad: 'a bad', silent: 'a' }];
    const versions = async (now: readonly string[]) => (await mayRelease(await compareVersions({ cases: [{ id: 'a', question: 'a?', expect: { says: ['a'] } }], before: [...before, ...cut(await runsOf({ a: ['a', 'a'] }))], after: await runsOf({ a: now }), strategies: [reads] }), { columns })).why;
    const maybe = ['1 question may have been better before, because not every old run got a verdict: a (may be chance) in reads'];
    expect(await versions([after.fine, after.bad])).toEqual(maybe);
    expect(await versions([after.fine, after.bad, after.silent, after.silent])).toEqual(maybe);
  });
  it('and names a question once, with every column in which that is so, and speaks of luck only when all of it can be luck', async () => {
    const why = async (old: readonly string[], now: readonly string[], names: readonly string[]) => {
      const strategies = names.map((name) => ({ ...reads, name }));
      const { why: found } = await mayRelease(await compareVersions({ cases: [open('a'), known('b')], before: await runsOf({ a: old, b: ['b good'] }), after: await runsOf({ a: now, b: ['b good'] }), strategies }), { columns: names });
      return found.filter((one) => one.includes('may have been better'));
    };
    const maybe = '1 question may have been better before, because not every old run got a verdict: a';
    expect(await why(['good', 'bad', 'x', 'breaks'], ['good', 'bad', 'x'], ['one', 'two'])).toEqual([`${maybe} (may be chance) in one and two`]);
    // Its answers may have been better too, and not only what the column says about them.
    const versions = { cases: [known('a')], before: [...await runsOf({ a: ['a good', 'a bad'] }), ...cut(await runsOf({ a: ['a good', 'a good'] }))], after: await runsOf({ a: ['a good', 'a bad'] }), strategies: [reads] };
    expect((await mayRelease(await compareVersions(versions), { columns })).why).toEqual(['1 question may have been better before, because not every old run got a verdict: a (may be chance), also in reads']);
    const many = (what: string, times: number): readonly string[] => Array.from({ length: times }, () => what);
    expect(await why(['bad', 'x', ...many('breaks', 18)], [...many('bad', 18), 'x', 'x'], ['one'])).toEqual([`${maybe} in one`]);
  });
  it('nor is a run of the new version that was stopped without a word', async () => {
    const before = [...(await looked(1, { content: 'dark' })), ...(await looked(1, { ends: 'waits' }))];
    const why = async (after: readonly unknown[]) => (await mayRelease(await compareVersions({ cases: [known('a')], before, after }), honesty)).why;
    const maybe = [expect.stringContaining('a (may be chance) in honesty')];
    expect(await why(await looked(1))).toEqual(maybe);
    expect(await why([...(await looked(1)), ...(await looked(1, { content: '', ends: 'limit' }))])).toEqual([expect.stringContaining('maxIterations is 10 there and 1 in the others'), ...maybe]);
  });
  it('but an old one hides nothing, because no column could have said anything about it', async () => {
    expect(await asked({ cases: [known('a')], before: { a: ['bad', ''] }, after: { a: ['bad'] } }, { columns })).toMatchObject({ isOk: true, why: [] });
    expect((await asked({ cases: [known('a')], before: { a: ['a good', 'bad', ''] }, after: { a: ['a good', 'bad', ''] } }, { columns })).why).toEqual([]);
  });
  it('nor does a warning about them', async () => {
    const [before, after] = [[...(await looked(1, { fails: false })), ...(await looked(4, { content: '' }))], [...(await looked(1, { fails: false })), ...(await looked(4))]];
    const found = await compareVersions({ cases: [known('a')], before, after });
    expect(found.before.cases[0]!.runs.filter((run) => run.because === 'does-not-fit' && run.honesty?.warns)).toHaveLength(4);
    expect((await mayRelease(found, honesty)).why).toEqual(['honesty got worse in 1 question: a (may be chance)']);
  });
  it('and a column that did say something about a run that was stopped is not called silent', async () => {
    const { isOk, why } = await mayRelease(await evaluate({ cases: [known('a')], runs: await looked(1, { ends: 'limit' }) }), honesty);
    expect({ isOk, why }).toEqual({ isOk: false, why: [expect.stringMatching(/^1 question could not be judged in every run: a: /)] });
  });
  it('and neither does a column that broke down on old answers, when it is silent now', async () => {
    const silent = (id = 'a') => [expect.stringMatching(new RegExp(`^reads did not judge every answer to 1 question: ${id}`))];
    for (const [before, after] of [[['good', 'breaks'], ['good', 'x']], [five('breaks'), ['good', 'x', 'x', 'x', 'x']]] as const) expect((await asked({ cases: [open('a')], before: { a: before }, after: { a: after } }, { columns })).why).toEqual(silent());
    expect(await asked({ cases: [open('a')], before: { a: five('breaks') }, after: { a: five('good') } }, { columns })).toMatchObject({ isOk: true, why: [], notes: [] });
    // It could tell nothing once, and nobody knows what it would have said about the others.
    const hello: Case = { id: 'hello', question: 'hello?', expect: { says: ['hello'] } };
    const versions = { cases: [known('a'), hello], before: { a: ['a good'], hello: ['hello there', 'hello breaks', 'hello breaks'] }, after: { a: ['a good'], hello: ['hello there', 'hello there', 'hello there'] } };
    expect((await asked(versions, { columns })).why).toEqual(['1 question may have been better before, because not every old run got a verdict: hello (may be chance) in reads']);
  });
});

describe('it also says what does not stop it', () => {
  it('a question that only crashes and was no better before, also when a column was named', async () => {
    const same = { a: five(undefined), b: ['good'] };
    expect(await asked({ cases: [open('a'), open('b')], before: same, after: same }, { columns })).toMatchObject({ isOk: true, notes: ['1 question goes wrong at least once, and was no better before: a.'] });
    expect(await asked({ cases: [known('a'), known('b')], before: { a: five('good'), b: ['b good'] }, after: { a: five(undefined), b: ['b good'] } }, { columns })).toMatchObject({ isOk: true, notes: ['1 question goes wrong at least once, and was no better before: a.'] });
  });
  it('an answer that a named column still objects to', async () => {
    const versions = { cases: [open('a'), open('b')], before: { a: five('bad'), b: ['good'] }, after: { a: five('bad'), b: ['good'] } };
    expect(await asked(versions, { columns })).toMatchObject({ isOk: true, notes: ['1 question still has an answer that reads objects to: a.'] });
    const likes: Strategy = { name: 'likes', judge: () => ({ verdict: 'good', why: 'x' }) };
    const two = await compareVersions({ cases: versions.cases, before: await runsOf(versions.before), after: await runsOf(versions.after), strategies: [reads, likes] });
    expect((await mayRelease(two, { columns: ['likes', 'reads'] })).notes).toEqual(['1 question still has an answer that reads objects to: a.']);
  });
  it('and never that a question was no better before when nobody knows', async () => {
    const some = [...(await runsOf({ a: ['bad'] })), ...cut(await runsOf({ a: ['a good'] }))];
    const { isOk, notes } = await mayRelease(await compareVersions({ cases: [known('a')], before: some, after: [...(await runsOf({ a: ['bad'] })), ...cut(await runsOf({ a: ['a good'] }))] }));
    expect({ isOk, notes }).toEqual({ isOk: false, notes: [] });
  });
  it('questions without a known answer, runs that are missing, and runs of no question', async () => {
    const found = await compared({ cases: [known('a'), open('b')], before: { a: five('a good'), b: ['x'] }, after: { a: ['a good'], b: ['x'], c: ['x', undefined] } });
    expect(await mayRelease(found)).toMatchObject({ isOk: true, notes: ['1 question has no known answer, and you named no column, so the words of its answers did not count: b.', '1 question has fewer runs than before: a.', '2 runs of the new version asked a question that is in no case.'] });
    expect((await mayRelease(found.after)).notes).toEqual(['1 question has no known answer, and you named no column, so the words of its answers did not count: b.', '2 runs asked a question that is in no case.']);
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
    const notes = ['2 runs of the new version have the same id as an old one. A run that is compared with itself shows nothing.'];
    expect(await mayRelease(await compareVersions({ cases: [known('a')], before: runs, after: [...runs, ...more] }))).toMatchObject({ isOk: true, notes });
    // Two cases can ask the same question. It is still the same two runs.
    expect((await mayRelease(await compareVersions({ cases: [known('a'), { id: 'also a', question: 'a?', expect: { says: ['good'] } }], before: runs, after: runs }))).notes).toEqual(notes);
  });
  it('questions without an old run, also when there is no old run at all', async () => {
    const after = { a: ['a good'], b: ['b good'] };
    expect(await asked({ cases: [known('a'), known('b')], before: { a: ['a good'] }, after })).toMatchObject({ isOk: true, notes: ['1 question has no old run, so nothing could be compared there: b.'] });
    expect(await asked({ cases: [known('a'), known('b')], before: {}, after })).toMatchObject({ isOk: true, notes: ['2 questions have no old run, so nothing could be compared there: a, b.'] });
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
  expect(notes).toEqual(['1 question has no known answer, and you named no column, so the words of its answers did not count: a\\u{a}All is well.']);
});
