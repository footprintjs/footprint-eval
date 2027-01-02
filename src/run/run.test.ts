/** From the settings to the files, with real agents and a scripted model. */
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Agent, askHuman, defineTool } from 'agentfootprint';
import { InMemoryStore, MEMORY_STRATEGIES, MEMORY_TYPES, defineMemory } from 'agentfootprint/memory';
import { mock, type LLMRequest } from 'agentfootprint/providers';
import { conversationRedaction } from 'agentfootprint/security';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { agentThat, callThat, inARow, net, ownSteps } from '../../test/support/wholeFlowcharts.js';
import { compareVersions, evaluate, type Case } from '../index.js';
import { recordingsIn } from '../recording/index.js';
import { InvalidRunError, runCases, type RunSettings } from './index.js';

const home = await mkdtemp(join(tmpdir(), 'footprint-eval-run-'));
afterAll(() => rm(home, { recursive: true }));
let savedIn: string;
let told: string[];
let count = 0;
beforeEach(() => { savedIn = join(home, String(count++)); told = []; });

const cases: readonly Case[] = ['one', 'two', 'three'].map((id) => ({ id, question: `Is it ${id}?`, expect: { says: [id] } }));
type Answer = (asked: readonly string[]) => unknown;
/** Says the last question back. */
const echo: Answer = (asked) => `Yes: ${asked.at(-1)!}`;
const agent = (model = 'm', answer: Answer = echo) => Agent.create({
  provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond: ({ messages }: LLMRequest) => answer(messages.filter(({ role }) => role === 'user').map(({ content }) => content as string)) } as never), model,
}).system('x').build();
const breaks: Answer = () => { throw new Error('no power'); };
const run = <Name extends string>(versions: RunSettings<Name>['versions'], more: Partial<RunSettings<Name>> = {}) => runCases<Name>({ cases, versions, times: 5, atMost: 30, savedIn, tell: (line) => told.push(line), ...more });
const filesIn = async (folder = savedIn) => (await readdir(folder, { recursive: true, withFileTypes: true })).filter((one) => one.isFile() && one.name !== 'plan.json').map(({ name }) => name);
const resultsOf = async (runs: readonly unknown[], some = cases) => (await evaluate({ cases: some, runs })).cases.map(({ result, runs: { length } }) => [result, length]);

describe('two versions, three questions, five times', () => {
  it('are 30 runs, 30 files and 30 agents, and the versions take turns', async () => {
    const order: string[] = [];
    const built = (name: string) => () => { order.push(name); return agent(name); };
    const result = await run({ old: built('old'), new: built('new') });
    expect(result).toMatchObject({ made: 30, failed: 0, found: 0, missing: 0 });
    expect(await filesIn()).toHaveLength(30);
    expect(order).toHaveLength(30);
    // Each question goes to both versions in a row, and another version begins each round.
    const [odd, even] = [['old', 'new'], ['new', 'old']];
    expect(order).toEqual([odd, even, odd, even, odd].flatMap((pair) => [...pair, ...pair, ...pair]));
    expect(result.runs.old).toHaveLength(15);
    expect(await resultsOf(result.runs.new)).toEqual([['right', 5], ['right', 5], ['right', 5]]);
    expect(told).toEqual(['3 questions, 2 versions, 5 times each. 30 runs to make.', '30 new runs.']);
    expect(result.told).toEqual(told);
    expect((await compareVersions({ cases, before: result.runs.old, after: result.runs.new })).cases[0]!.difference).toMatchObject({ field: 'llm.model', before: '"old"', after: '"new"' });
  });
  it('stopped after 12 and started again, are 18 more', async () => {
    let built = 0;
    const until12 = () => { if (built === 12) throw new Error('the lid was closed'); built++; return agent(); };
    await expect(run({ old: until12, new: until12 })).rejects.toThrow('old could not build its agent: the lid was closed');
    expect(await filesIn()).toHaveLength(12);
    built = 0;
    const count18 = () => { built++; return agent(); };
    const again = await run({ old: count18, new: count18 }, { goOn: true, atMost: 18 });
    expect(again).toMatchObject({ made: 18, found: 12, missing: 0 });
    expect(built).toBe(18);
    expect(await filesIn()).toHaveLength(30);
    expect([again.runs.old.length, again.runs.new.length]).toEqual([15, 15]);
    expect(told.at(-2)).toMatch(/^3 questions, 2 versions, 5 times each\. 12 runs are in .+ already, made on .+\. 18 to make\.$/);
    expect(told.at(-1)).toMatch(/^18 new runs, beside 12 runs made on .+\.$/);
  });
  it('once they are there, cost nothing more, and it says from when they are', async () => {
    await run({ old: agent, new: agent } as never);
    const again = await run({ old: () => { throw new Error('nobody needs me'); } } as never, { goOn: true });
    expect(again).toMatchObject({ made: 0, found: 15 });
    expect(told.at(-1)).toMatch(/^No new run\. Here are the 15 runs made on .+\. What you changed since then, for example in the code of a tool, is not in them\.$/);
  });
});

describe('before the first run', () => {
  const none = () => { throw new Error('nothing may be built'); };
  it('it refuses more runs than you allowed', async () => {
    await expect(run({ old: none, new: none }, { atMost: 29 })).rejects.toThrow('30 runs are to be made, and atMost allows 29');
    expect(await filesIn(home)).not.toContain('plan.json');
    expect(told).toEqual([]);
  });
  it('it does not take old runs for new ones, unless you say so', async () => {
    await run({ old: () => agent() }, { times: 1 });
    await expect(run({ old: none }, { times: 1 })).rejects.toThrow(/holds 3 runs already, made on .+\. With goOn: true they are kept/);
  });
  it('it does not mix questions', async () => {
    await run({ old: () => agent() }, { times: 1 });
    const other = [{ ...cases[0]!, question: 'Is it one or two?' }, { ...cases[1]!, after: ['Hello?'] }, cases[2]!];
    await expect(run({ old: none }, { times: 2, goOn: true, cases: other })).rejects.toThrow('"one" asked "Is it one?" when these runs were made, and now it asks "Is it one or two?". The same is true of "two". Give a changed question a new id, or take another folder');
    // Another expectation changes no run, a new question is only missing, and one that is not asked any more is left out.
    const more = [{ ...cases[0]!, expect: { says: ['yes'] } }, { id: 'four', question: 'Is it four?', expect: { says: ['four'] } }];
    const result = await run({ old: () => agent() }, { times: 1, goOn: true, cases: more });
    expect(result).toMatchObject({ made: 1, found: 1 });
    // And the questions from before are not forgotten, because their runs are still there.
    await expect(run({ old: none }, { times: 1, goOn: true, cases: other.slice(1) })).rejects.toThrow('"two" asked');
  });
  it('it does not touch a folder with other files in it, and says what is damaged', async () => {
    await mkdir(savedIn);
    await writeFile(join(savedIn, 'my-book.txt'), 'x');
    await expect(run({ old: none })).rejects.toThrow('holds other files already');
    await expect(run({ old: none }, { savedIn: join(savedIn, 'my-book.txt') })).rejects.toThrow('is a file, and a folder is needed');
    await rm(join(savedIn, 'my-book.txt'));
    await run({ old: () => agent() }, { times: 1 });
    await writeFile(join(savedIn, 'old', 'one.1.json'), '{"format":');
    await expect(run({ old: none }, { times: 1, goOn: true })).rejects.toThrow(/one\.1\.json is damaged/);
    await writeFile(join(savedIn, 'old', 'one.1.json'), await readFile(join(savedIn, 'old', 'two.1.json')));
    await expect(run({ old: none }, { times: 1, goOn: true })).rejects.toThrow(/one\.1\.json asks "Is it two\?", and not "Is it one\?"/);
  });
  it('it says when so few runs can tell nothing', async () => {
    await run({ old: () => agent(), new: () => agent() }, { times: 3 });
    expect(told[1]).toBe('With 3 runs of every question no difference can be told from luck. That takes 4 or more, and with 4 only for a question that was never right in one version and is always right in the other.');
  });
});

describe('it stops', () => {
  it('when a version is built otherwise than before, and keeps that run apart', async () => {
    await run({ old: () => agent('a'), new: () => agent('b') }, { times: 2 });
    await expect(run({ old: () => agent('a'), new: () => agent('c') }, { times: 3, goOn: true })).rejects.toThrow(/^new is built otherwise than in the 6 runs that are there already: llm\.model is "c" now, and was "b"\. Take another folder for it\. The new run is kept in .+set-aside/);
    expect((await readdir(join(savedIn, 'new'))).filter((name) => name.endsWith('.json'))).toHaveLength(6);
    expect(await readdir(join(savedIn, 'new', 'set-aside'))).toHaveLength(1);
    // And with the version that was meant, it goes on. The old version had its turn first, so one run is there already.
    expect(await run({ old: () => agent('a'), new: () => agent('b') }, { times: 3, goOn: true })).toMatchObject({ made: 5, found: 13 });
  });
  it('when one agent is given twice', async () => {
    const one = agent();
    await expect(run({ old: () => one })).rejects.toThrow('old gave back an agent that was asked already');
  });
  it('when a version cannot be judged at all', async () => {
    await expect(run({ old: () => agent(), net: () => net({ a: agentThat('x'), b: agentThat('y') }) })).rejects.toThrow('The runs of net cannot be judged: the flowchart ended in several places at once, so it gave no one answer. So this one was not saved');
    expect(await readdir(join(savedIn, 'net')).catch(() => [])).toEqual([]);
  });
  it.each<[string, readonly string[] | undefined]>([['one question', undefined], ['a conversation', ['My number is 5551234']]])('when an agent hides what it was asked, after one run and before that is saved anywhere: %s', async (_, after) => {
    const hides = () => Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, reply: 'x' }), model: 'm', redact: conversationRedaction() } as never).system('x').build();
    await expect(run({ old: hides }, { cases: [{ id: 'a', question: 'And now?', ...(after && { after }), expect: { says: ['x'] } }] })).rejects.toThrow('old, "a", run 1 cannot be judged, because its file does not say what was asked. So it was not saved');
    expect(await filesIn()).toEqual([]);
  });
  it('when nothing answers, as with a wrong key, and says how to make those runs again', async () => {
    await expect(run({ old: () => agent('m', breaks) })).rejects.toThrow(/^3 runs of old in a row failed before any model answered: no power\. .+ delete .+one\.1\.json, .+two\.1\.json, .+three\.1\.json$/);
    expect(await filesIn()).toHaveLength(3);
  });
  it('but not when an agent fails now and then, or only after a model has answered', async () => {
    const oneAndThree: Answer = (asked) => (asked[0] === 'Is it two?' ? echo(asked) : breaks(asked));
    expect(await run({ old: () => agent('m', oneAndThree) }, { times: 2 })).toMatchObject({ made: 6, failed: 4 });
    const look = defineTool({ name: 'look', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => 'seen' });
    const later = () => { let calls = 0; return Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond: () => { if (calls++ > 0) throw new Error('no power'); return { content: '', toolCalls: [{ id: 'c', name: 'look', args: {} }] }; } } as never), model: 'm' }).tool(look).build(); };
    expect(await run({ old: later }, { times: 2, savedIn: join(savedIn, 'other') })).toMatchObject({ made: 6, failed: 6 });
  });
  it.each<[string, object, string]>([
    ['no agent', { old: () => ({}) }, 'old gives back no agent or flowchart of AgentFootprint'],
    ['nothing', { old: () => undefined }, 'old gives back no agent or flowchart of AgentFootprint'],
  ])('when a version gives back %s', async (_, versions, why) => { await expect(run(versions as never)).rejects.toThrow(why); });
});

describe('a run that fails', () => {
  it('is saved, counts as wrong, and is not made again', async () => {
    const sometimes: Answer = (asked) => (asked[0] === 'Is it two?' ? breaks(asked) : echo(asked));
    const { runs, failed } = await run({ old: () => agent('m', sometimes) }, { times: 2 });
    expect(failed).toBe(2);
    expect(await resultsOf(runs.old)).toEqual([['right', 2], ['wrong', 2], ['right', 2]]);
    expect(told.at(-1)).toBe('6 new runs. 2 of them failed, and count as wrong. The first: old, "two", run 1: no power');
    expect(await run({ old: () => agent() }, { times: 2, goOn: true })).toMatchObject({ made: 0, found: 6 });
  });
});

it('gives every run a conversation of its own, also when its agents share a memory', async () => {
  const store = new InMemoryStore();
  const remembers = () => Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond: ({ messages }: LLMRequest) => String(JSON.stringify(messages).split('Is it').length - 1) } as never), model: 'm' }).memory(defineMemory({ id: 'talk', type: MEMORY_TYPES.EPISODIC, strategy: { kind: MEMORY_STRATEGIES.WINDOW, size: 10 }, store })).build();
  const { runs } = await run({ old: remembers }, { times: 2 });
  expect((await evaluate({ cases: cases.map((one) => ({ ...one, expect: { says: ['1'] } })), runs: runs.old })).cases.flatMap(({ runs: all }) => all.map(({ because }) => because))).toEqual(Array.from({ length: 6 }, () => 'always-the-same'));
});

describe('a question with others before it', () => {
  const later = [{ id: 'west', question: 'And West?', after: ['East?', 'North?'], expect: { says: ['3: And West'] } }];
  const counts: Answer = (asked) => `${String(asked.length)}: ${asked.at(-1)!}`;
  it('is asked in its conversation, and is one run and one file', async () => {
    const { runs } = await run({ old: () => agent('m', counts) }, { cases: later, times: 2 });
    expect(await filesIn()).toHaveLength(2);
    expect(await resultsOf(runs.old, later as never)).toEqual([['right', 2]]);
    expect(await run({ old: () => agent('m', counts) }, { cases: later, times: 2, goOn: true })).toMatchObject({ made: 0, found: 2 });
  });
  it('has one name for the whole conversation, and every run another, so that a memory finds the turns before and nothing else', async () => {
    const { runs } = await run({ old: () => agent('m', counts) }, { cases: later, times: 2 });
    const names = runs.old.map((file) => recordingsIn(file).map((one) => (one as { recording: { snapshot: { sharedState: { runIdentity?: { conversationId?: string } } } } }).recording.snapshot.sharedState.runIdentity?.conversationId));
    expect(names.map((some) => [some.length, new Set(some).size])).toEqual([[3, 1], [3, 1]]);
    expect(names.flat().every((name) => name?.startsWith('run-'))).toBe(true);
    expect(new Set(names.flat()).size).toBe(2);
  });
  it('is refused for something that holds no conversation', async () => {
    await expect(run({ old: () => inARow(callThat('x')) }, { cases: later })).rejects.toThrow('old cannot hold a conversation, because what it builds has no followUp, and a case has an "after". A single agent has one, and a whole flowchart has none');
  });
  it('counts as failed when the agent failed before it came to that question', async () => {
    const second: Answer = (asked) => (asked.length === 2 ? breaks(asked) : counts(asked));
    const { runs, failed } = await run({ old: () => agent('m', second) }, { cases: later, times: 1 });
    expect(failed).toBe(1);
    const { cases: [west], unmatched } = await evaluate({ cases: later, runs: runs.old });
    expect(west).toMatchObject({ result: 'wrong', runs: [{ because: 'failed' }] });
    expect(unmatched).toEqual([]);
  });
  it('is not tested when the agent waits for a person on the way', async () => {
    const ask = defineTool({ name: 'ask', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => askHuman('May I?') });
    const waits = () => Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [{ toolCalls: [{ id: 'c', name: 'ask', args: {} }] }] as never }), model: 's' }).tool(ask).build();
    const { runs, failed } = await run({ old: waits }, { cases: later, times: 1 });
    expect(failed).toBe(0);
    expect((await evaluate({ cases: later, runs: runs.old })).cases[0]).toMatchObject({ result: 'not tested', runs: [{ because: 'no-answer' }] });
  });
});

describe('a limit in dollars', () => {
  const priced = { prices: { m: { input: 1, output: 1 } } };
  it('stops before a run that could pass it, counts what is in the folder too, and says so', async () => {
    const answer: Answer = (asked) => ({ content: echo(asked), toolCalls: [], usage: { input: 1_000_000, output: 1 } });
    const once = await run({ old: () => agent('m', answer) }, { ...priced, limit: 4.5 });
    expect(once).toMatchObject({ made: 4, missing: 11 });
    expect(told.at(-1)).toMatch(/^11 runs were not made, because another one could pass the limit: 4 of 4\.5 dollars are spent, and the dearest run cost 1\.$/);
    expect(await run({ old: () => agent('m', answer) }, { ...priced, limit: 6.5, goOn: true })).toMatchObject({ made: 2, found: 4, missing: 9 });
  });
  it('is no empty promise: without a price for a model it stops after one run', async () => {
    await expect(run({ old: () => agent('other') }, { ...priced, limit: 5 })).rejects.toThrow('The limit cannot be kept, because the cost of a run is not known: there is no price for other');
    expect(await filesIn()).toHaveLength(1);
  });
});

it.each<[Partial<RunSettings>, string]>([
  [{ version: {} } as never, '"version" means nothing here. There is: cases, versions'],
  [{ versions: {} }, 'versions names each version'],
  [{ versions: { old: agent() } } as never, '"old" is a function that builds a new agent'],
  [{ versions: { ' ': () => agent() } }, 'a version has no name'],
  [{ times: 0 }, 'times is'], [{ times: 1.5 }, 'times is'], [{ atMost: 0 }, 'atMost is'], [{ savedIn: '' }, 'savedIn is'], [{ goOn: 'yes' } as never, 'goOn is'], [{ tell: 'x' } as never, 'tell is'],
  [{ limit: 5 }, 'limit needs prices'], [{ limit: 0, prices: {} }, 'limit is the most'],
])('refuses %j', async (wrong, why) => {
  const refused = run({ old: () => agent() }, wrong as never);
  await expect(refused).rejects.toThrow(InvalidRunError);
  await expect(refused).rejects.toThrow(why);
});

describe('a whole flowchart', () => {
  const row = (says = 'Yes: one, two, three', system?: string) => () => inARow(agentThat('First.', { ...(system !== undefined && { system }) }), callThat(says));
  it('is asked like an agent, and its runs are kept and gone on with', async () => {
    const versions = { old: row('No.'), new: row() };
    const { runs, ...result } = await run(versions, { times: 2 });
    expect(result).toMatchObject({ made: 12, failed: 0 });
    expect(await resultsOf(runs.new)).toEqual([['not tested', 2], ['not tested', 2], ['not tested', 2]]);
    expect(await run(versions, { times: 3, goOn: true })).toMatchObject({ made: 6, found: 12 });
  });
  it('is not mixed with runs of another build, also when only an agent inside it changed', async () => {
    await run({ old: row() }, { times: 1 });
    await expect(run({ old: row(undefined, 'Be long.') }, { times: 2, goOn: true })).rejects.toThrow('old is built otherwise than in the 3 runs that are there already: systemText in step-1 is "Be long." now, and was "Be short."');
  });
  it('without a model that always fails is no wrong key: every run is made, and counts as wrong', async () => {
    const { runs, ...result } = await run({ old: () => ownSteps('') }, { times: 2 });
    expect(result).toMatchObject({ made: 6, failed: 6 });
    expect(await resultsOf(runs.old)).toEqual([['wrong', 2], ['wrong', 2], ['wrong', 2]]);
  });
});
