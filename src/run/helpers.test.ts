import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { namesIn, readJson, unfinishedName, writeJson } from './disk.js';
import { lookInto } from './look.js';
import { asidePathOf, fileName, isNamedAsRun, nthOf, pathOf } from './names.js';
import { inTurns } from './order.js';
import { whatChanged, writePlan } from './plan.js';
import { purseFor } from './purse.js';
import { costSentence, endSentence, luckSentence, nameOf, planSentence, whatItSays, whenMade } from './words.js';

const home = await mkdtemp(join(tmpdir(), 'footprint-eval-helpers-'));
afterAll(() => rm(home, { recursive: true }));

/** A saved run that was asked `q`. */
const file = (events: readonly object[], failed = false, userPrompt = 'q') => ({
  format: 'agentfootprint.recording.v1', run: { runId: 'r', complete: true, droppedEvents: 0 },
  recording: { snapshot: { sharedState: {} }, events: [{ type: 'agentfootprint.agent.turn_start', payload: { userPrompt } }, ...events, failed ? { type: 'agentfootprint.error.fatal' } : { type: 'agentfootprint.agent.turn_end', payload: { finalContent: 'x', durationMs: 1 } }] },
});

describe('fileName', () => {
  it('leaves a plain name as it is', () => expect(['sent', 'new_rule-2', '4'].map(fileName)).toEqual(['sent', 'new_rule-2', '4']));
  it('never leads out of the folder, and never gives two names one file, also on a computer that takes A and a for one', () => {
    const names = ['..', '../..', '/etc/x', 'a/b', 'a\\b', 'a.1', 'A', 'a', 'É', 'é', '', '問い', '.hidden', 'x'.repeat(500), `${'x'.repeat(500)}y`, 'Con: 1?', '\n'];
    const files = names.map(fileName);
    for (const file of files) expect(file).toMatch(/^[a-z0-9][a-z0-9_-]{0,59}$/);
    expect(new Set(files).size).toBe(names.length);
  });
  it('makes one path for every run, and finds its number again', () => {
    expect(pathOf('runs', { version: 'old', id: 'sent', nth: 3 })).toBe(join('runs', 'old', 'sent.3.json'));
    expect(asidePathOf('runs', { version: 'old', id: 'sent', nth: 3 }, 7)).toBe(join('runs', 'old', 'set-aside', 'sent.3.7.json'));
    expect(['sent.3.json', 'sent.12.json', 'sent.0.json', 'sent.json', 'sent.3.json.unfinished', 'sent-2.3.json', 'sent.x.json'].map((file) => nthOf(file, 'sent'))).toEqual([3, 12, undefined, undefined, undefined, undefined, undefined]);
    expect(['sent.3.json', 'new_rule-2.12.json', 'plan.json', 'sent.json', 'sent.0.json', '.sent.1.json.x', 'my book.1.json'].map(isNamedAsRun)).toEqual([true, true, false, false, false, false, false]);
  });
});

it('inTurns begins every round with another version, and asks a question after those before it', () =>
  expect(inTurns([{ id: 'a', question: 'A' }, { id: 'b', question: 'B', after: ['A'] }], ['x', 'y', 'z'], 2).map(({ version, id, asks, nth }) => [version, id, asks.join('>'), nth].join(' '))).toEqual([
    'x a A 1', 'y a A 1', 'z a A 1', 'x b A>B 1', 'y b A>B 1', 'z b A>B 1',
    'y a A 2', 'z a A 2', 'x a A 2', 'y b A>B 2', 'z b A>B 2', 'x b A>B 2',
  ]));

describe('the disk', () => {
  it('writes a file whole, and leaves nothing unfinished', async () => {
    await writeJson(join(home, 'deep', 'er', 'a.json'), { a: 1 });
    expect(await readdir(join(home, 'deep', 'er'))).toEqual(['a.json']);
    expect(await readJson(join(home, 'deep', 'er', 'a.json'))).toEqual({ a: 1 });
  });
  it('leaves the file as it was when the new one cannot be finished', async () => {
    await writeJson(join(home, 'kept.json'), { a: 1 });
    await expect(writeJson(join(home, 'kept.json'), { a: 2n })).rejects.toThrow('BigInt');
    expect(await readJson(join(home, 'kept.json'))).toEqual({ a: 1 });
    // Something else stands under that name. Nothing is left beside it.
    await mkdir(join(home, 'taken', 'a.json', 'inside'), { recursive: true });
    await expect(writeJson(join(home, 'taken', 'a.json'), { a: 2 })).rejects.toThrow();
    expect(await readdir(join(home, 'taken'))).toEqual(['a.json']);
  });
  it('gives a file another name while it is written, each time a new one, and a hidden one', async () => {
    const path = join(home, 'writes', 'old.1.json');
    const names = Array.from({ length: 3 }, () => unfinishedName(path));
    expect(new Set(names).size).toBe(3);
    await mkdir(join(home, 'writes'));
    for (const name of names) await writeFile(name, '{"ha');
    expect(await namesIn(join(home, 'writes'))).toEqual({ files: [], folders: [] });
    // Many at the same moment, and every one is whole.
    await Promise.all(Array.from({ length: 20 }, (_, a) => writeJson(path, { a })));
    expect(await readJson(path)).toEqual({ a: expect.any(Number) as number });
  });
  it('tells a file that is not there from a damaged one', async () => {
    expect(await readJson(join(home, 'nothing.json'))).toBeUndefined();
    await writeFile(join(home, 'half.json'), '{"a":');
    await expect(readJson(join(home, 'half.json'))).rejects.toThrow('half.json is damaged');
  });
  it('leaves out hidden names', async () => {
    await mkdir(join(home, 'some', 'inside'), { recursive: true });
    for (const name of ['.DS_Store', 'a.json']) await writeFile(join(home, 'some', name), '');
    expect(await namesIn(join(home, 'some'))).toEqual({ files: ['a.json'], folders: ['inside'] });
    expect(await namesIn(join(home, 'nowhere'))).toEqual({ files: [], folders: [] });
  });
});

it('whatChanged compares questions by their id, and does not take "nothing before it" for a change', () => {
  const plan = { format: 'footprint-eval.runs.v1', cases: [{ id: 'a', question: 'A' }, { id: 'b', question: 'B', after: ['A'] }] } as const;
  const expected = { unknown: true } as const;
  expect(whatChanged(plan, [{ id: 'a', question: 'A', after: [], expect: expected }, { id: 'c', question: 'C', expect: expected }])).toBeUndefined();
  expect(whatChanged(plan, [{ id: 'b', question: 'B', expect: expected }])).toContain('"b" asked "B (after: A)" when these runs were made, and now it asks "B".');
});

it('lookInto gives back the runs of a question in their order, 2 before 10', async () => {
  const [savedIn, cases] = [join(home, 'many'), [{ id: 'a', question: 'A', expect: { unknown: true } }] as const];
  await writePlan(savedIn, undefined, cases);
  for (const nth of [1, 2, 10]) await writeJson(pathOf(savedIn, { version: 'old', id: 'a', nth }), file([], false, 'A'));
  const { kept, all } = await lookInto({ savedIn, cases, versions: { old: () => { throw new Error('nothing is built'); } } });
  expect([kept.map(({ nth }) => nth), all]).toEqual([[1, 2, 10], 3]);
});

describe('purseFor', () => {
  const at = { meta: { runtimeStageId: 'call#1' } };
  const call = (input: number, model = 'm') => [{ type: 'agentfootprint.stream.llm_start', payload: { model, provider: 'anthropic' }, ...at }, { type: 'agentfootprint.stream.llm_end', payload: { usage: { input, output: 1 } }, ...at }];
  const prices = { m: { input: 1, output: 0 } };
  it('adds up what the runs cost, every turn of a conversation too', () => {
    const purse = purseFor(prices, 10);
    expect(purse.count(file(call(1_000_000)))).toBeUndefined();
    expect(purse.count({ format: 'footprint-eval.talk.v1', asks: ['q', 'q'], turns: [file(call(2_000_000)), file(call(1_000_000))] })).toBeUndefined();
    expect([purse.sum(), purse.hasRoom()]).toEqual([{ spent: 4, dearest: 3, known: 4, unknown: 0 }, true]);
  });
  it('has no room as soon as a run like the dearest one could pass the limit, and always has room without one', () => {
    const [tight, open] = [purseFor(prices, 3), purseFor(prices)];
    const exact = purseFor(prices, 4);
    for (const purse of [tight, exact, open]) purse.count(file(call(2_000_000)));
    expect([tight.hasRoom(), exact.hasRoom(), open.hasRoom()]).toEqual([false, true, true]);
  });
  it('says why a cost is not known, and counts a run that failed like the dearest one', () => {
    const purse = purseFor(prices, 10);
    purse.count(file(call(2_000_000)));
    expect(purse.count(file(call(1, 'other')))).toBe('there is no price for other');
    expect(purse.count(file([], true))).toBeUndefined();
    // It counts against the limit, and is no cost that anybody knows.
    expect(purse.sum()).toEqual({ spent: 6, dearest: 2, known: 2, unknown: 2, why: expect.stringMatching(/^there is no price for other; ./) as string });
    // What a run cost before a call that never ended counts too, when that is more than any other run cost.
    const [broke, cutOff] = [purseFor(prices, 10), { type: 'agentfootprint.stream.llm_start', payload: { model: 'm', provider: 'anthropic' }, meta: { runtimeStageId: 'call#2' } }];
    for (const one of [file(call(2_000_000)), file([...call(5_000_000), cutOff], true)]) broke.count(one);
    expect(broke.sum()).toMatchObject({ spent: 7, dearest: 5, known: 2, unknown: 1 });
    // Every reason is told once.
    const same = purseFor(prices, 10);
    for (const one of [file(call(1, 'other')), file(call(1, 'other')), file(call(1, 'other'), true)]) same.count(one);
    expect(same.sum().why!.split('; ').filter((one) => one === 'there is no price for other')).toHaveLength(1);
    // Three times 0.1 dollars are 0.3.
    const tenths = purseFor(prices, 0.3);
    for (const hasRoom of [true, true, true, false]) { expect(tenths.hasRoom()).toBe(hasRoom); tenths.count(file(call(100_000))); }
    // In another order it comes to the same.
    const turned = purseFor(prices, 10);
    for (const one of [file([], true), file(call(1, 'other')), file(call(2_000_000))]) turned.count(one);
    expect(turned.sum()).toMatchObject({ spent: 6, dearest: 2, known: 2, unknown: 2 });
  });
});

describe('the sentences', () => {
  const size = { cases: 3, versions: 2, times: 5, savedIn: 'runs' };
  const kept = (...at: readonly number[]) => at.map((wallClockMs, i) => ({ version: 'old', id: 'a', asks: ['A'], nth: i + 1, file: { recording: { events: [{ meta: { wallClockMs } }] } } }));
  const noon = new Date(2027, 0, 2, 12, 5).getTime();
  it('say from when the runs are', () => {
    expect(whenMade(kept(noon))).toMatch(/^ made on 2 Jan 2027, 12:05$/);
    expect(whenMade(kept(noon + 86_400_000, noon))).toBe(' made from 2 Jan 2027, 12:05 to 3 Jan 2027, 12:05');
    expect(whenMade([{ ...kept(1)[0]!, file: {} }])).toBe('');
  });
  it('say what will be done', () => {
    expect(planSentence(size, [], 30)).toBe('3 questions, 2 versions, 5 times each. 30 runs to make.');
    expect(planSentence({ ...size, cases: 1, versions: 1, times: 1 }, kept(noon), 0)).toBe('1 question, 1 version, once each. 1 run is in runs already, made on 2 Jan 2027, 12:05. None to make.');
  });
  it.each([[2, 3, 4], [2, 4, undefined], [1, 1, undefined], [3, 4, 5], [3, 5, undefined], [4, 5, 6], [4, 6, undefined]])('with %d versions and %d times, luck asks for %s', (versions, times, needed) => {
    const said = luckSentence(3, versions, times);
    if (needed === undefined) expect(said).toBeUndefined();
    else expect(said).toContain(`${versions > 2 ? ` when ${String(versions)} versions are compared at once` : 'from luck'}. That takes ${String(needed)} or more`);
  });
  it('say what came of it', () => {
    const made = kept(noon, noon).map((one) => ({ ...one, hasFailed: false }));
    expect(endSentence(made, [])).toBe('2 new runs.');
    expect(endSentence([made[0]!, { ...made[1]!, hasFailed: true, error: new Error('no power') }], kept(noon))).toBe('2 new runs, beside 1 run made on 2 Jan 2027, 12:05. 1 of them failed, and counts as wrong. The first: old, "a", run 2: no power');
    expect(nameOf(made[1]!)).toBe('old, "a", run 2');
  });
  it('say what it cost, also when two amounts look alike', () => {
    const sum = { spent: 0.01234, dearest: 0.01, known: 0.01234, unknown: 0, limit: Infinity, runs: 3, missing: 0 };
    expect(costSentence(sum)).toBe('All 3 runs in the folder together cost 0.0123 dollars.');
    expect(costSentence({ ...sum, spent: 0.49996, limit: 0.5, missing: 1 })).toBe('1 run was not made, because another one could pass the limit: 0.49996 of 0.5 dollars are spent, and the dearest run cost 0.01.');
  });
  it('never say a cost that nobody knows', () => {
    const sum = { spent: 6, dearest: 2, known: 2, unknown: 2, why: 'there is no price for x', limit: Infinity, runs: 3, missing: 0 };
    expect(costSentence(sum)).toBe('1 run in the folder cost 2 dollars. What the other 2 cost is not known: there is no price for x.');
    expect(costSentence({ ...sum, runs: 4, known: 4 })).toBe('2 runs in the folder together cost 4 dollars. What the other 2 cost is not known: there is no price for x.');
    expect(costSentence({ ...sum, runs: 4, unknown: 1 })).toContain('What the other one cost is not known');
    expect(costSentence({ ...sum, runs: 1, unknown: 0, known: 1 })).toBe('This run cost 1 dollar.');
    expect(costSentence({ ...sum, runs: 2, known: 0 })).toBe('What the 2 runs in the folder cost is not known: there is no price for x.');
    expect(costSentence({ ...sum, runs: 1, unknown: 1, known: 0 })).toBe('What this run cost is not known: there is no price for x.');
    expect(costSentence({ ...sum, limit: 7, missing: 4 })).toContain('6 of 7 dollars are spent, and the dearest run cost 2. That counts 2 runs of unknown cost like the dearest one.');
  });
  it('say that there is nothing, and count one as one', () => {
    expect(endSentence([], [])).toBe('No new run.');
    expect(endSentence([], kept(noon))).toMatch(/^No new run\. Here is the run made on 2 Jan 2027, 12:05\. What/);
  });
  it('do not repeat a whole page that an error holds', () => expect([whatItSays(new Error('x'.repeat(1000))).length, whatItSays('plain'), whatItSays(undefined)]).toEqual([301, 'plain', 'undefined']));
});
