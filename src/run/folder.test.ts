/** One folder, used more than once: nothing in it is paid for twice, mixed or overwritten. With real agents and a scripted model. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';

import { Agent, defineTool } from 'agentfootprint';
import { mock, type LLMRequest } from 'agentfootprint/providers';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import type { Case } from '../index.js';
import { runCases, type RunSettings } from './index.js';
import { MARK, holdFolder } from './lock.js';
import { lookInto } from './look.js';
import { jobFor } from './parts.js';

const home = await mkdtemp(join(tmpdir(), 'footprint-eval-folder-'));
afterAll(() => rm(home, { recursive: true }));
let savedIn: string;
let told: string[];
let count = 0;
beforeEach(() => { savedIn = join(home, String(count++)); told = []; });

const [one, two, three] = ['one', 'two', 'three'].map((id): Case => ({ id, question: `Is it ${id}?`, expect: { says: [id] } })) as [Case, Case, Case];
const agent = (model = 'm', answer: (asked: string) => unknown = (asked) => ({ content: `Yes: ${asked}`, toolCalls: [], usage: { input: 1_000_000, output: 1 } })) => Agent.create({
  provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond: ({ messages }: LLMRequest) => answer(messages.filter(({ role }) => role === 'user').at(-1)!.content as string) } as never), model,
}).system('x').build();
const breaks = (): never => { throw new Error('no power'); };
const none = (): never => { throw new Error('nothing may be built'); };
const run = (versions: RunSettings['versions'], more: Partial<RunSettings> = {}) => runCases({ cases: [one, two, three], versions, times: 1, atMost: 30, savedIn, tell: (line) => told.push(line), ...more });
const filesIn = async (folder: string): Promise<readonly string[]> => (await readdir(join(savedIn, folder)).catch((): string[] => [])).filter((name) => name.endsWith('.json')).sort();

describe('the limit in dollars', () => {
  const dollars = { prices: { m: { input: 1, output: 0 }, other: { input: 1, output: 0 } }, goOn: true };
  it('counts every run in the folder, whichever version it is of and whatever it was asked', async () => {
    expect(await run({ a: () => agent() }, { ...dollars, times: 2, limit: 4.5 })).toMatchObject({ made: 4, missing: 2 });
    expect(await run({ b: none }, { ...dollars, limit: 4.5 })).toMatchObject({ made: 0, missing: 3 });
    expect(await run({ a: none }, { ...dollars, cases: [{ ...one, id: 'four', question: 'Is it four?' }], limit: 4.5 })).toMatchObject({ made: 0, missing: 1 });
    expect(told.at(-1)).toContain('4 of 4.5 dollars are spent');
    expect(await run({ b: () => agent() }, { ...dollars, limit: 5 })).toMatchObject({ made: 1, missing: 2 });
    expect(await run({ b: () => agent() }, { ...dollars, cases: [one] })).toMatchObject({ made: 0, missing: 0 });
    expect(told.at(-1)).toBe('All 5 runs in the folder together cost 5 dollars.');
    expect(told.some((line) => line.includes('Here are the .'))).toBe(false);
  });
  it('and the runs that were set aside', async () => {
    await run({ a: () => agent() }, dollars);
    for (const limit of [4, 5]) await expect(run({ a: () => agent('other') }, { ...dollars, times: 2, limit })).rejects.toThrow('a is built otherwise than in the 3 runs');
    // Each of the two has a name of its own.
    expect(await filesIn('a/set-aside')).toHaveLength(2);
    expect(await run({ a: none }, { ...dollars, times: 2, limit: 5.5 })).toMatchObject({ made: 0, missing: 3 });
    expect(told.at(-1)).toContain('5 of 5.5 dollars are spent');
  });
  it('comes to the same sum in every start, also when a run fails before a dearer one', async () => {
    const costs = (input: number, fails = 0) => { let asked = 0; return () => agent('m', () => { if (++asked === fails) throw new Error('no power'); return { content: 'x', toolCalls: [], usage: { input: input * 1_000_000, output: 1 } }; }); };
    const both = { a: costs(1, 1), b: costs(3) };
    // The first run fails, and counts like the 3 dollars of the next one.
    expect(await run(both, { ...dollars, cases: [one], times: 9, limit: 11 })).toMatchObject({ made: 3, failed: 1 });
    expect(told.at(-1)).toMatch(/: 9 of 11 dollars are spent, and the dearest run cost 3\. That counts 1 run of unknown cost like the dearest one\.$/);
    for (const versions of [both, { b: none, a: none }]) {
      expect(await run(versions, { ...dollars, cases: [one], times: 9, limit: 11 })).toMatchObject({ made: 0 });
      expect(told.at(-1)).toContain(': 9 of 11 dollars are spent');
    }
  });
  it('is no promise when the cost of one of them is not known', async () => {
    await run({ a: () => agent('nameless') });
    expect(await run({ b: () => agent() }, { prices: dollars.prices, goOn: true })).toMatchObject({ made: 3 });
    expect(told.at(-1)).toBe('3 runs in the folder together cost 3 dollars. What the other 3 cost is not known: there is no price for nameless.');
    await expect(run({ b: none }, { ...dollars, limit: 5 })).rejects.toThrow(/^The limit cannot be kept, because the cost of a run is not known: there is no price for nameless \(.+one\.1\.json\)$/);
  });
});

describe('runs are not mixed', () => {
  it('when a version is built otherwise, also when it is asked something else than before', async () => {
    await run({ new: () => agent('b') }, { cases: [one, two] });
    await expect(run({ new: () => agent('c') }, { cases: [three], goOn: true })).rejects.toThrow('new is built otherwise than in the 2 runs that are there already: llm.model is "c" now, and was "b"');
    expect(await run({ new: () => agent('b') }, { cases: [three], goOn: true })).toMatchObject({ made: 1, found: 0 });
  });
  it('with those of other versions, without a word', async () => {
    await run({ old: () => agent() });
    await expect(run({ new: none })).rejects.toThrow(/holds 3 runs already\. With goOn: true/);
  });
  it('with a file that is no run, or that had another conversation', async () => {
    const later = { ...two, after: ['Hello?'] };
    await run({ old: () => agent() }, { cases: [one, later] });
    await rename(join(savedIn, 'old', 'two.1.json'), join(savedIn, 'old', 'one.1.json'));
    await rm(join(savedIn, 'plan.json'));
    await expect(run({ old: none }, { cases: [{ ...one, question: two.question }], goOn: true })).rejects.toThrow(/one\.1\.json asks "Is it two\? \(after: Hello\?\)", and not "Is it two\?"\. Take it out/);
    for (const text of ['{}', 'null']) {
      await writeFile(join(savedIn, 'old', 'one.1.json'), text);
      await expect(run({ old: none }, { goOn: true })).rejects.toThrow(/one\.1\.json is no run that can be judged: not a saved recording\. Take it out/);
    }
  });
  it('but a question may change as long as no run was made', async () => {
    await expect(run({ old: none })).rejects.toThrow('nothing may be built');
    expect(await run({ old: () => agent() }, { cases: [{ ...one, question: 'Is it me?' }] })).toMatchObject({ made: 1 });
  });
});

describe('two at once', () => {
  it('do not pay twice: the second one is refused, and nothing is left in the way', async () => {
    const both = await Promise.allSettled([run({ old: () => agent() }), run({ new: () => agent() })]);
    expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(both.find((one) => one.status === 'rejected')!.reason).toMatchObject({ name: 'InvalidRunError', message: expect.stringMatching(/is in use: another program makes runs there, or another call in this one\. .+ delete .+in-use\.json$/) as string });
    expect(await readdir(savedIn)).not.toContain(MARK);
    expect([...(await filesIn('old')), ...(await filesIn('new'))]).toHaveLength(3);
  });
  it('notice each other also when one was done before the other began', async () => {
    const settings = { cases: [one], versions: { old: none }, times: 1, atMost: 1, savedIn, tell: () => undefined };
    const job = jobFor(settings, await lookInto(settings));
    await run({ old: () => agent() });
    await job.parts.begin();
    await job.close();
    expect(job.trouble()).toMatchObject({ message: expect.stringContaining('holds other runs now than a moment ago') as string });
  });
  it('never replace a run: it is looked for again before the next one is made', async () => {
    const writes = () => { mkdirSync(join(savedIn, 'old'), { recursive: true }); writeFileSync(join(savedIn, 'old', 'two.1.json'), 'mine'); return agent(); };
    await expect(run({ old: writes })).rejects.toThrow(/two\.1\.json is there by now, so something else writes into this folder/);
    expect(await readFile(join(savedIn, 'old', 'two.1.json'), 'utf8')).toBe('mine');
    expect(await filesIn('old')).toEqual(['one.1.json', 'two.1.json']);
  });
  it('holdFolder goes by whether the other program still runs', async () => {
    const leave = async (mark: unknown) => { await mkdir(savedIn, { recursive: true }); await writeFile(join(savedIn, MARK), typeof mark === 'string' ? mark : JSON.stringify(mark)); };
    const gone = spawnSync(process.execPath, ['--eval', '0']).pid;
    // Number 1 belongs to the computer itself, and runs as long as that does.
    for (const mark of [{ pid: process.pid, computer: hostname() }, { pid: 1, computer: hostname() }, { pid: gone, computer: 'another one' }, { pid: 0, computer: hostname() }, {}, '']) {
      await leave(mark);
      await expect(holdFolder(savedIn)).rejects.toThrow('is in use');
    }
    await leave({ pid: gone, computer: hostname() });
    const letGo = await holdFolder(savedIn);
    await expect(holdFolder(savedIn)).rejects.toThrow('is in use');
    await letGo();
    await (await holdFolder(savedIn))();
    expect(await readdir(savedIn)).toEqual([]);
    // Many at the same moment, after one that was killed.
    await leave({ pid: gone, computer: hostname() });
    const many = await Promise.allSettled(Array.from({ length: 20 }, () => holdFolder(savedIn)));
    expect(many.filter(({ status }) => status === 'fulfilled').length).toBeLessThanOrEqual(1);
    // While one clears up, no other one does.
    await leave({ pid: gone, computer: hostname() });
    await writeFile(join(savedIn, `${MARK}.clearing`), '');
    await expect(holdFolder(savedIn)).rejects.toThrow('is in use');
  });
});

describe('a damaged folder is no dead end', () => {
  it.each(['{"form', '{"format":"footprint-eval.runs.v1","cases":[null]}', '{"format":"footprint-eval.runs.v1","cases":[{"id":"one","question":"Is it one?","after":"x"}]}', '{"format":"footprint-eval.runs.v9","cases":[]}'])('without its plan the runs say what they were asked: %s', async (text) => {
    await run({ old: () => agent() });
    await writeFile(join(savedIn, 'plan.json'), text);
    await expect(run({ old: none }, { goOn: true })).rejects.toThrow(/plan\.json is damaged, or not from this version of footprint-eval\. If it comes from footprint-eval, delete it and start again with goOn: true.+ If not, take another folder/);
    await rm(join(savedIn, 'plan.json'));
    await expect(run({ old: none })).rejects.toThrow('holds 3 runs already, made on');
    // Also when only another version is asked now, or another question.
    await expect(run({ new: none }, { goOn: true })).rejects.toThrow('nothing may be built');
    await rm(join(savedIn, 'plan.json'));
    await expect(run({ old: none }, { goOn: true, cases: [{ ...one, id: 'four', question: 'Is it four?' }] })).rejects.toThrow('nothing may be built');
    await rm(join(savedIn, 'plan.json'));
    expect(await run({ old: () => agent() }, { goOn: true, times: 2 })).toMatchObject({ made: 3, found: 3 });
  });
  it('but a folder of somebody else stays one, also when its files have such names', async () => {
    await mkdir(join(savedIn, 'pages'), { recursive: true });
    for (const [name, text] of [['page.1.json', '{"a":1}'], ['page.2.json', '{"ha']] as const) await writeFile(join(savedIn, 'pages', name), text);
    await expect(run({ old: none }, { goOn: true })).rejects.toThrow('holds other files already');
    // A recording that somebody else saved there.
    await run({ old: () => agent() }, { cases: [one], savedIn: `${savedIn}-mine` });
    await writeFile(join(savedIn, 'pages', 'chat.json'), await readFile(join(`${savedIn}-mine`, 'old', 'one.1.json')));
    await expect(run({ old: none }, { goOn: true })).rejects.toThrow('holds other files already');
  });
  it('a program that was killed while it wrote leaves only a hidden file, and that is in nobody\'s way', async () => {
    await mkdir(join(savedIn, 'old'), { recursive: true });
    for (const name of ['.plan.json.x', join('old', '.one.1.json.x')]) await writeFile(join(savedIn, name), '{"ha');
    await rm(join(savedIn, 'old'), { recursive: true });
    expect(await run({ old: () => agent() })).toMatchObject({ made: 3, found: 0 });
  });
  it('a folder somewhere else, with a link to it, holds its runs as well', async () => {
    await run({ old: () => agent() });
    await rename(join(savedIn, 'old'), `${savedIn}-elsewhere`);
    await symlink(`${savedIn}-elsewhere`, join(savedIn, 'old'));
    expect(await run({ old: none }, { goOn: true })).toMatchObject({ made: 0, found: 3 });
  });
});

describe('what it tells', () => {
  it('stops for a version in which nothing answers, also when another one does', async () => {
    await expect(run({ old: () => agent(), new: () => agent('wrong name', breaks) }, { times: 5 })).rejects.toThrow('3 runs of new in a row failed before any model answered: no power');
    expect(await filesIn('new')).toHaveLength(3);
    expect(await filesIn('old')).toHaveLength(3);
  });
  it('and counts them for each version by itself, and names all that are to be made again', async () => {
    const why = await run({ old: () => agent('m', breaks), new: () => agent('m', breaks) }, { times: 5 }).catch((error: Error) => error.message) as string;
    expect(why).toMatch(/^3 runs of old in a row failed before any model answered: no power\./);
    // The one that ends it counts too.
    expect(told.at(-1)).toMatch(/^5 new runs\. 5 of them failed/);
    expect([await filesIn('old'), await filesIn('new')].map(({ length }) => length)).toEqual([3, 2]);
    // Who does what it says has nothing left of the wrong key.
    for (const path of why.split(' delete ')[1]!.split(', ')) await rm(path);
    expect([await filesIn('old'), await filesIn('new')]).toEqual([[], []]);
    expect(await run({ old: () => agent(), new: () => agent() }, { goOn: true })).toMatchObject({ made: 6, failed: 0, found: 0 });
  });
  it('names exactly the runs that no model answered: also single ones, and those of an earlier start or of other questions', async () => {
    const mine = (...names: string[]): string[] => names.map((name) => join(savedIn, name));
    const namedBy = async (...given: Parameters<typeof run>): Promise<string[]> => (await run(...given).then(() => '', (error: Error) => error.message)).split(' delete ')[1]?.split(', ') ?? [];
    // `old` answers two questions, and breaks off at the third one after its model had answered.
    let asked = 0;
    const once = (question: string) => { if (question === one.question) return breaks(); if (question !== three.question) return 'x'; if (++asked % 2 === 0) breaks(); return { content: '', toolCalls: [{ id: '1', name: 'no such tool', args: {} }] }; };
    const old = { old: () => agent('m', once) };
    expect(await run(old)).toMatchObject({ made: 3, failed: 2 });
    const now = { ...old, new: () => agent('m', breaks) };
    expect(await namedBy(now, { goOn: true })).toEqual(mine('old/one.1.json', 'new/one.1.json', 'new/two.1.json', 'new/three.1.json'));
    expect((await namedBy(now, { goOn: true, cases: [two, three], times: 3 })).sort()).toEqual(mine('new/one.1.json', 'new/three.1.json', 'new/three.2.json', 'new/two.1.json', 'new/two.2.json', 'new/two.3.json', 'old/one.1.json'));
  });
  it('says what an agent failed with that came to no question', async () => {
    const early = () => Object.assign(agent(), { run: () => Promise.reject(new Error('no such plan')) });
    await expect(run({ old: early } as never)).rejects.toThrow('no such plan');
    expect(await filesIn('old')).toEqual([]);
  });
  it('says how many of the runs that are there failed', async () => {
    await run({ old: () => agent('m', (asked) => (asked === two.question ? breaks() : 'x')) });
    await run({ old: () => agent() }, { times: 2, goOn: true });
    expect(told.slice(-2)).toEqual([expect.stringMatching(/3 runs are in .+ already, made on .+, of which 1 failed\. 3 to make\.$/), expect.stringMatching(/^3 new runs, beside 3 runs made on .+, of which 1 failed\.$/)]);
  });
  it('goes by the runs that are there, when it says how few are enough', async () => {
    const both = { old: () => agent(), new: () => agent() };
    await run(both, { times: 4, cases: [one] });
    told = [];
    await run(both, { times: 2, cases: [one], goOn: true });
    await run(both, { times: 2, cases: [one, two], goOn: true });
    expect(told.filter((line) => line.includes('from luck'))).toEqual([expect.stringMatching(/^With 2 runs of every question/)]);
  });
  it('says why a run could not be saved', async () => {
    const big = defineTool({ name: 'big', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => ({ n: 1n }) as never });
    let calls = 0;
    const gives = () => Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond: () => (calls++ === 0 ? { content: '', toolCalls: [{ id: 'c', name: 'big', args: {} }] } : 'x') } as never), model: 'm' }).tool(big).build();
    await expect(run({ old: gives })).rejects.toThrow(/^old, "one", run 1: nothing could be saved: .*BigInt/);
    expect(await filesIn('old')).toEqual([]);
  });
});

it('counts before it lists, so a mistyped number is refused and not worked through', async () =>
  expect(run({ old: none }, { times: 20_000_000_000, atMost: 10 })).rejects.toThrow('60000000000 runs are to be made, and atMost allows 10'));
it('speaks of one run as of one', async () => {
  await run({ old: () => agent() }, { cases: [one] });
  await expect(run({ old: none }, { cases: [one] })).rejects.toThrow('holds 1 run already');
  await expect(run({ old: () => agent('other') }, { cases: [one], times: 2, goOn: true })).rejects.toThrow('than in the run that is there already');
});
it('counts only the runs that it wants when it says how many are missing', async () => {
  await run({ old: () => agent() }, { times: 5, cases: [one] });
  await expect(run({ old: none }, { times: 2, cases: [one, two], atMost: 1, goOn: true })).rejects.toThrow('2 runs are to be made, and atMost allows 1');
});
it('goes by the settings as they were when it was called', async () => {
  const [versions, cases]: [Record<string, () => ReturnType<typeof agent>>, Case[]] = [{ old: () => agent() }, [one]];
  const going = run(versions, { cases });
  versions['old'] = none;
  versions['new'] = none;
  cases.push(two);
  expect(await going).toMatchObject({ made: 1 });
});
