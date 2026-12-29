/** Conversations, on runs AgentFootprint really recorded: what was asked before counts, and a turn that is missing is never guessed. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Agent, allow, defineTool, deny, type ToolMiddleware } from 'agentfootprint';
import { defineMemory, InMemoryStore, MEMORY_STRATEGIES, MEMORY_TYPES } from 'agentfootprint/memory';
import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';
import { mock, type LLMProvider } from 'agentfootprint/providers';
import { afterAll, describe, expect, it } from 'vitest';

import { aiJudge, backed, tone } from '../src/aiJudge/index.js';
import { casesFrom, compareVersions, evaluate, evaluationText, type Case, type Look, type Strategy } from '../src/index.js';
import { dataOf } from '../src/dashboard/data.js';
import { findPatterns } from '../src/patterns/index.js';
import { askPeople, helpful } from '../src/people/index.js';

const heat: Readonly<Record<string, number>> = { East: 38115, West: 72604, North: 41250 };
const siteIn = (text: string): string => Object.keys(heat).find((one) => text.includes(one)) ?? 'Moon';
const readSite = defineTool({ name: 'read_site', description: 'd', inputSchema: { type: 'object', properties: { site: { type: 'string' } } }, execute: ({ site }: { site: string }) => { if (site === 'Moon') throw new Error('no such site 99999'); return { heat: heat[site] }; } });
interface Talking { run(input: { message: string }, options?: { sessionId: string }): Promise<unknown>; followUp(message: string): Promise<unknown> }
/** Asks its tool for the site in the last question. "And both?" it answers out of what it was told before. */
const agentOf = (memory?: unknown, rules: readonly ToolMiddleware[] = []): Talking => {
  const respond = ({ messages }: { messages: readonly { role: string; content: string }[] }) => {
    const [last, asked] = [messages.at(-1)!, messages.filter(({ role }) => role === 'user').at(-1)!.content];
    if (asked === 'And both?') return messages.flatMap(({ content }) => content.match(/\d{5}/g) ?? []).filter((one, at, all) => all.indexOf(one) === at).join(' and ') || 'I do not know.';
    if (last.role === 'user') return { content: '', toolCalls: [{ id: `c${String(messages.length)}`, name: 'read_site', args: { site: siteIn(asked) } }] };
    return `It is at ${last.content.match(/\d+/)?.[0] ?? 'nothing'}.`;
  };
  const agent = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond } as never), model: 'scripted' }).system('Answer from the tools.').tool(readSite);
  if (rules.length > 0) agent.toolMiddleware(...rules);
  return (memory === undefined ? agent : agent.memory(memory as never)).build() as never;
};
const recorded = async (agent: Talking, go: () => Promise<unknown>): Promise<unknown> => {
  const recorder = recordRun(agent as never);
  await go().catch(() => undefined);
  const file = JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true } }))) as unknown;
  recorder.stop();
  return file;
};
/** One talk, saved turn by turn. */
async function talk(questions: readonly string[], agent = agentOf()): Promise<readonly unknown[]> {
  const files: unknown[] = [];
  for (const [at, message] of questions.entries()) files.push(await recorded(agent, () => (at === 0 ? agent.run({ message }) : agent.followUp(message))));
  return files;
}
/** The same with a memory and a session. Then a file does not hold what was said before. */
async function remembered(questions: readonly string[], sessionId = 's-1'): Promise<readonly unknown[]> {
  const agent = agentOf(defineMemory({ id: 'm', type: MEMORY_TYPES.EPISODIC, strategy: { kind: MEMORY_STRATEGIES.WINDOW, size: 10 }, store: new InMemoryStore() } as never));
  const files: unknown[] = [];
  for (const message of questions) files.push(await recorded(agent, () => agent.run({ message }, { sessionId })));
  return files;
}

const [east, west, north] = ['How hot is East?', 'And West?', 'How hot is North?'];
const cases: readonly Case[] = [
  { id: 'east', question: east!, expect: { says: ['38115'] } },
  { id: 'west', question: west!, after: [east!], expect: { says: ['72604'] } },
];
const resultsOf = async (runs: readonly unknown[], some = cases) => (await evaluate({ cases: some, runs })).cases.map(({ result }) => result);
const [told, kept] = [await talk([east!, west!]), await remembered([east!, west!])];

describe('a question later in a conversation', () => {
  it('is judged by what the files say about it, whatever their order', async () => {
    for (const files of [told, kept]) for (const some of [files, [...files].reverse()]) expect(await resultsOf(some)).toEqual(['right', 'right']);
  });
  it('is another question after something else, and the report says so', async () => {
    const found = await evaluate({ cases, runs: [...told.slice(0, 1), ...(await talk([north!, west!]))] });
    expect(found.cases.map(({ result }) => result)).toEqual(['right', 'not tested']);
    expect(evaluationText(found)).toContain('a saved run asks this question, but before it was asked "How hot is North?", and not "How hot is East?"');
    expect(found.unmatched).toHaveLength(2);
  });
  it('is not one that was asked first, and the other way round', async () => {
    const first = await talk([west!]);
    expect(await resultsOf([...told.slice(0, 1), ...first])).toEqual(['right', 'not tested']);
    expect(await resultsOf([...told], [{ id: 'west', question: west!, after: [], expect: { says: ['72604'] } }])).toEqual(['not tested']);
    expect(await resultsOf(first, [{ id: 'west', question: west!, after: [], expect: { says: ['72604'] } }])).toEqual(['right']);
  });
  it('without a word about it, any run that asks the question counts', async () => {
    const any: Case = { id: 'west', question: west!, expect: { says: ['72604'] } };
    expect((await evaluate({ cases: [any], runs: [...told, ...(await talk([west!]))] })).cases[0]!.runs.map(({ result }) => result)).toEqual(['right', 'right']);
  });
  it('stands with what was asked before it on the dashboard, so that nobody takes it for a first question', async () => {
    const found = await evaluate({ cases: [...cases, { id: 'west first', question: west!, after: [], expect: { says: ['72604'] } }], runs: told });
    expect(found.cases.map(({ after }) => after)).toEqual([undefined, [east], []]);
    const page = JSON.stringify(dataOf({ versions: [{ name: 'A', evaluation: found }] }));
    for (const words of ['"How hot is East?"', '"And West? (after: How hot is East?)"', '"And West? (asked first)"']) expect(page).toContain(words);
  });
  it('is one line in a comparison', async () => {
    const changes = await compareVersions({ cases, before: told, after: await talk([east!, west!]) });
    expect(changes.counts).toMatchObject({ 'still right': 2 });
  });
});

describe('a turn that is missing', () => {
  it('makes a question "not tested", never right, also where the case does not mind what was asked before', async () => {
    for (const after of [[east!], undefined]) {
      const found = await evaluate({ cases: [{ id: 'west', question: west!, ...(after && { after }), expect: { says: ['72604'] } }], runs: [kept[1]!] });
      expect(found.cases[0]).toMatchObject({ result: 'not tested', runs: [{ because: 'turn-missing', why: expect.stringContaining('it is not known what was asked in turn 1 of this conversation') as unknown }] });
    }
  });
  it('is not looked at by a strategy either, because it cannot know what the question means', async () => {
    const seen: string[] = [];
    const found = await evaluate({ cases, runs: [kept[1]!], strategies: [{ name: 'own', judge: ({ question }) => { seen.push(question); return { verdict: 'good', why: 'x' }; } }] });
    expect(seen).toEqual([]);
    expect(found.cases[1]!.runs[0]!.cells.find(({ column }) => column === 'own')).toMatchObject({ verdict: 'cannot tell' });
  });
  it('is not missing when the file itself holds it', async () => expect(await resultsOf([told[1]!], cases.slice(1))).toEqual(['right']));
  it('is no turn of another conversation', async () => expect(await resultsOf([kept[1]!, (await remembered([east!], 's-2'))[0]!], cases.slice(1))).toEqual(['not tested']));
  it('is not guessed when two files say different things, and known when they agree', async () => {
    const [same, other] = [(await remembered([east!]))[0]!, (await remembered([north!]))[0]!];
    expect(await resultsOf([...kept, same], cases.slice(1))).toEqual(['right']);
    expect(await resultsOf([...kept, other], cases.slice(1))).toEqual(['not tested']);
  });
  it('is not known either when it was hidden', async () => {
    const hidden = JSON.parse(JSON.stringify(told[1]).replaceAll(east!, 'How hot is [REDACTED]?')) as unknown;
    expect((await evaluate({ cases, runs: [hidden] })).cases[1]!.runs[0]!.because).toBe('turn-missing');
  });
});

describe('cases out of conversations', () => {
  const kinds = (runs: readonly unknown[], known: readonly Case[] = []) => casesFrom(runs, known).map(({ question, after }) => [question, after]);
  it('say what was asked before, whatever the order of the files', async () => {
    const files = [...told, ...(await talk([west!]))];
    const wanted = [[east, undefined], [west, [east]], [west, []]];
    for (const some of [files, [...files].reverse()]) expect(new Set(kinds(some).map((one) => JSON.stringify(one)))).toEqual(new Set(wanted.map((one) => JSON.stringify(one))));
    expect((await evaluate({ cases: casesFrom(files), runs: files })).cases.map(({ runs }) => runs.length)).toEqual([1, 1, 1]);
  });
  it('leave out what you have, and what has a turn missing', async () => {
    expect(kinds(told, cases)).toEqual([]);
    expect(kinds(await talk([west!]), cases)).toEqual([[west, []]]);
    expect(kinds([kept[1]!])).toEqual([]);
  });
});

describe('whoever judges is told what was said before', () => {
  const folder = mkdtempSync(join(tmpdir(), 'talks-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));
  const sent: { system: string; message: { before?: unknown; tools?: { returned: unknown }[] } }[] = [];
  const provider: LLMProvider = { name: 'pretended', complete: async ({ systemPrompt = '', messages }) => {
    sent.push({ system: systemPrompt, message: JSON.parse(messages[0]!.content) as never });
    return { content: '{"why":"x","verdict":"good"}', toolCalls: [], usage: { input: 5, output: 5 }, stopReason: 'stop' };
  } };
  const judge = aiJudge({ provider, model: 'm', price: { input: 1, output: 1 }, limit: 1, savedIn: folder });
  const both: Case = { id: 'both', question: 'And both?', after: [east!, west!], expect: { says: ['38115', '72604'] } };
  const before = [{ question: east, answer: 'It is at 38115.' }, { question: west, answer: 'It is at 72604.' }];

  it('a strategy of yours', async () => {
    const seen: (Look['before'] | null)[] = [];
    const strategy: Strategy = { name: 'own', judge: (look) => { seen.push(look.before ?? null); return { verdict: 'good', why: 'x' }; } };
    for (const files of [told, kept]) await evaluate({ cases, runs: files, strategies: [strategy] });
    expect(seen).toEqual([null, before.slice(0, 1), null, before.slice(0, 1)]);
  });
  it('the AI judge, and with "backed" also what the tools returned then', async () => {
    const files = await talk([east!, west!, 'And both?']);
    const found = await evaluate({ cases: [both], runs: files, strategies: [judge(tone), judge(backed)] });
    expect(found.cases[0]!.result).toBe('right');
    expect(sent.map(({ message }) => message.before)).toEqual([before, before]);
    expect(sent.every(({ system }) => system.includes('Read it only to understand the question.'))).toBe(true);
    expect(sent[1]!.message.tools).toEqual([{ tool: 'read_site', input: { site: 'East' }, returned: '{"heat":38115}' }, { tool: 'read_site', input: { site: 'West' }, returned: '{"heat":72604}' }]);
  });
  it('nothing of a tool that failed then', async () => {
    sent.length = 0;
    await evaluate({ cases: [{ id: 'west', question: west!, after: ['How hot is the Moon?'], expect: { says: ['72604'] } }], runs: await talk(['How hot is the Moon?', west!]), strategies: [judge(backed)] });
    expect(JSON.stringify(sent[0]!.message.tools)).toBe('[{"tool":"read_site","input":{"site":"West"},"returned":{"heat":72604}}]');
  });
  it('and never what a rule had withheld from the agent then', async () => {
    sent.length = 0;
    const hide: ToolMiddleware = { name: 'hide', onToolResult: () => deny('not for you') };
    await evaluate({ cases, runs: await talk([east!, west!], agentOf(undefined, [hide])), strategies: [judge(backed)] });
    expect(JSON.stringify(sent.at(-1)!.message.tools)).toBe('[{"tool":"read_site","input":{"site":"East"},"returned":"not for you"},{"tool":"read_site","input":{"site":"West"},"returned":"not for you"}]');
  });
  // The guide names this as a limit. When this test fails, AgentFootprint has begun to say it, and the limit can go.
  it('and the later file does not say that a rule had changed what a tool was asked for then', async () => {
    const north: ToolMiddleware = { name: 'always North', onToolCall: ({ args }) => allow({ ...args, site: 'North' }, 'East is closed') };
    const files = await talk([east!, 'And both?'], agentOf(undefined, [north]));
    expect(JSON.stringify(files[0])).toContain('changedArgKeys');
    expect(JSON.stringify(files[1])).not.toMatch(/changedArgKeys|always North|East is closed/);
  });
  it('and "backed" cannot tell when the file does not hold what the tools returned then', async () => {
    sent.length = 0;
    const found = await evaluate({ cases, runs: kept, strategies: [judge(backed)] });
    expect(found.cases[1]!.runs[0]!.cells.find(({ column }) => column === 'backed')).toMatchObject({ verdict: 'cannot tell', why: 'the file does not hold what the tools returned earlier in this conversation' });
  });
  it('people, on their page, and an answer with a missing turn is not on it', () => {
    expect(askPeople({ runs: told, ask: [helpful] })).toContain('"before":[{"question":"How hot is East?","answer":"It is at 38115."}]');
    expect(() => askPeople({ runs: [kept[1]!], ask: [helpful] })).toThrow('there is no answer to judge');
  });
});

it('a pattern is looked for among runs that were asked the same after the same', async () => {
  const { questions } = await findPatterns([...told, ...(await talk([north!, west!])), ...(await talk([west!]))]);
  // East, West after East, North, West after North, and West alone.
  expect(questions.asked).toBe(5);
});
