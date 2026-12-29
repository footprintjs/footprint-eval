/** Conversations of which a file does not hold everything, on runs AgentFootprint really recorded. What was asked before is then not known, and never a guess. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Agent, defineRAG, defineTool, indexDocuments, slidingWindow, tokenBudget } from 'agentfootprint';
import { defineMemory, InMemoryStore, MEMORY_TYPES, mockEmbedder } from 'agentfootprint/memory';
import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';
import { mock } from 'agentfootprint/providers';
import { afterAll, describe, expect, it } from 'vitest';

import { aiJudge, backed } from '../src/aiJudge/index.js';
import { casesFrom, evaluate, type Look, type Strategy } from '../src/index.js';
import { readAll } from '../src/recording/index.js';
import { script, talk as hold } from '../src/talk/index.js';

interface Message { readonly role: string; readonly content: string }
interface Built { run(input: { message: string; identity?: { conversationId: string } }, options?: { sessionId: string }): Promise<unknown>; followUp(message: string): Promise<unknown> }
type Builder = ReturnType<typeof Agent.create>;

const heat: Readonly<Record<string, string>> = { East: '38115', West: '72604', North: '41250' };
const filler = 'and a long table of numbers that nobody needs '.repeat(16);
const read = defineTool({ name: 'read_site', description: 'd', inputSchema: { type: 'object', properties: { site: { type: 'string' } } }, execute: ({ site }: { site: string }) => `${site}: ${heat[site]!} ${filler}` });
const own = ({ role, content }: Message): boolean => role === 'user' && !content.startsWith('[');
/** Reads the site in the last question, and says what it read. */
const respond = ({ messages }: { readonly messages: readonly Message[] }) => {
  const [last, asked] = [messages.at(-1)!, messages.filter(own).at(-1)?.content ?? ''];
  if (own(last)) return { content: '', toolCalls: [{ id: `c${String(messages.length)}`, name: 'read_site', args: { site: Object.keys(heat).find((one) => asked.includes(one)) ?? 'East' } }] };
  return `It is at ${/\d{5}/.exec(last.content)?.[0] ?? '38115'}.`;
};
const agentOf = (change: (agent: Builder) => unknown, options: object = {}, answers: unknown = respond, tool = read): Built =>
  (change(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond: answers } as never), model: 'scripted', ...options }).system('Answer.').tool(tool)) as Builder).build() as never;
/** A memory of whole messages. */
const messages = (store: InMemoryStore, more: object = {}) => defineMemory({ id: 'm', type: MEMORY_TYPES.EPISODIC, strategy: { kind: 'window', size: 10 }, store, ...more } as never);
const recorded = async (agent: Built, go: () => Promise<unknown>): Promise<unknown> => {
  const recorder = recordRun(agent as never);
  await go().catch(() => undefined);
  const file = JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true } }))) as unknown;
  recorder.stop();
  return file;
};
/** One talk, saved turn by turn. With a session, every question is a run of its own, and only the memory knows what was before. */
async function talk(agent: Built, questions: readonly string[], sessionId?: string, conversationId = 'c-1'): Promise<readonly unknown[]> {
  const files: unknown[] = [];
  for (const [at, message] of questions.entries()) files.push(await recorded(agent, () => (sessionId !== undefined ? agent.run({ message }, { sessionId }) : at === 0 ? agent.run({ message, identity: { conversationId } }) : agent.followUp(message))));
  return files;
}
const beforeOf = (files: readonly unknown[], question: string) => readAll(files).runs.find((run) => run.question === question)!.before;
/** What a case about this question says, by what the case was told of the questions before. */
const resultsOf = async (files: readonly unknown[], question: string, says: string, ...afters: readonly (readonly string[] | undefined)[]) =>
  (await evaluate({ cases: afters.map((after, at) => ({ id: String(at), question, ...(after && { after }), expect: { says: [says] } })), runs: files })).cases.map(({ result }) => result);

const savedIn = mkdtempSync(join(tmpdir(), 'footprint-eval-short-'));
afterAll(() => rmSync(savedIn, { recursive: true }));
const [east, west, again, north] = ['How hot is East?', 'And West?', 'Say that again?', 'And North?'];

/** What the column `backed` says about the question on the west, and what its judge was asked for that. */
async function backedIn(files: readonly unknown[], ...more: readonly Strategy[]): Promise<readonly [string, readonly string[]]> {
  const asked: string[] = [];
  const provider = { name: 'p', complete: async (request: unknown) => { asked.push(JSON.stringify(request)); return { content: '{"why":"x","verdict":"good"}', toolCalls: [], usage: { input: 1, output: 1 }, stopReason: 'stop' }; } };
  const judge = aiJudge({ provider: provider as never, model: `m${String(judges++)}`, price: { input: 1, output: 1 }, limit: 1, savedIn })(backed);
  const { cases } = await evaluate({ cases: [{ id: 'w', question: west, expect: { says: ['72604'] } }], runs: files, strategies: [judge, ...more] });
  return [cases[0]!.runs[0]!.cells.find(({ column }) => column === 'backed')!.verdict, asked];
}
let judges = 0;

describe('a conversation that was shortened', () => {
  it.each(['classic', 'dynamic', 'dynamic-grouped', 'dynamic-whole-pass'])('is not known, whatever the number of the turn says (%s)', async (reactMode) => {
    const files = await talk(agentOf((agent) => agent.window(slidingWindow({ maxMessages: 4, keepRecentTurns: 2 } as never)).answerLayer(false), { reactMode }), [east, west, again, north]);
    expect(beforeOf(files, east)).toEqual([]);
    for (const question of [west, again, north]) expect(beforeOf(files, question)).toEqual([undefined]);
    expect(await resultsOf(files, north, '41250', [east, west, again], [west, again], [east, west], [again], [], undefined)).toEqual(Array.from({ length: 6 }, () => 'not tested'));
  });
  it('is known while nothing was taken out and honesty is checked', async () => {
    const files = await talk(agentOf((agent) => agent.window(tokenBudget({ thresholdTokens: 100_000, keepRecentTurns: 2 }))), [east, west]);
    expect(beforeOf([files[1]], west)).toEqual([{ question: east, answer: 'It is at 38115.' }]);
    expect(await resultsOf([files[1]], west, '72604', [east], [])).toEqual(['right', 'not tested']);
  });
  it('is found in the other files when honesty is checked, and is not known without them', async () => {
    const files = await talk(agentOf((agent) => agent.window(slidingWindow({ maxMessages: 4, keepRecentTurns: 2 } as never))), [east, west, again, north]);
    expect(await resultsOf(files, north, '41250', [east, west, again], [again], [west, again])).toEqual(['right', 'not tested', 'not tested']);
    expect(await resultsOf(files.slice(1), north, '41250', [east, west, again], [west, again], [])).toEqual(['not tested', 'not tested', 'not tested']);
  });
  it('is not taken for the summary that stands in its place', async () => {
    const summarizer = mock({ respond: () => 'They asked about East.' } as never);
    const files = await talk(agentOf((agent) => agent.compaction({ thresholdTokens: 60, keepRecentTurns: 1, summarizer, model: 'cheap' } as never)), [east, west]);
    expect(JSON.stringify(files[1])).toContain('[compacted history');
    expect(beforeOf([files[1]], west)).toEqual([undefined]);
    expect(await resultsOf([files[1]], west, '72604', undefined, [])).toEqual(['not tested', 'not tested']);
    const looks: Look[] = [];
    expect(await backedIn(files, { name: 'sees', judge: (look) => { looks.push(look); return { verdict: 'good', why: 'x' }; } })).toEqual(['cannot tell', []]);
    expect(looks[0]!.before).toEqual([{ question: east, answer: 'It is at 38115.' }]);
  });
});

describe('an agent without its honesty layers', () => {
  it('does not say which earlier results it got, so its judge is not asked about a later answer', async () => {
    const [with_, without] = [await talk(agentOf((agent) => agent), [east, west]), await talk(agentOf((agent) => agent.answerLayer(false)), [east, west])];
    const [verdict, asked] = await backedIn(with_);
    expect([verdict, asked.length, asked[0]?.includes('38115') && asked[0].includes('72604')]).toEqual(['good', 1, true]);
    expect(await backedIn(without)).toEqual(['cannot tell', []]);
    // What was asked before is known all the same, and so are the results of a first answer.
    expect(beforeOf([without[1]], west)).toEqual([{ question: east, answer: 'It is at 38115.' }]);
    expect((await backedIn(await talk(agentOf((agent) => agent.answerLayer(false)), [west])))[0]).toBe('good');
  });
  it('is not believed about its turns when its memory cannot find the conversation, because nobody gave that a name', async () => {
    const forgetful = agentOf((agent) => agent.memory(messages(new InMemoryStore())).window(tokenBudget({ thresholdTokens: 20, keepRecentTurns: 2 })).answerLayer(false));
    const runs: unknown[] = [];
    for (const [at, message] of [east, west, again, north].entries()) runs.push(await recorded(forgetful, () => (at === 0 ? forgetful.run({ message }) : forgetful.followUp(message))));
    expect(await resultsOf(runs, north, '41250', [again], undefined, [east, west, again], [])).toEqual(Array.from({ length: 4 }, () => 'not tested'));
  });
  it('nor when it found the conversation, because its memory does not count a question that crashed, and the agent was told of that one', async () => {
    const sent: (readonly Message[])[] = [];
    const crashing = (asked: { readonly messages: readonly Message[] }) => {
      sent.push([...asked.messages]);
      if (asked.messages.filter(own).at(-1)?.content === west && asked.messages.at(-1)!.role === 'tool') throw new Error('no power');
      return respond(asked);
    };
    const short = defineTool({ name: 'read_site', description: 'd', inputSchema: { type: 'object', properties: { site: { type: 'string' } } }, execute: ({ site }: { site: string }) => `${site}: ${heat[site]!}` });
    const files = await talk(agentOf((agent) => agent.memory(messages(new InMemoryStore())).window(slidingWindow({ maxMessages: 4, keepRecentTurns: 2 } as never)).answerLayer(false), {}, crashing, short), [east, west, north]);
    expect(sent.find((some) => some.at(-1)!.content === north)!.filter(own).map(({ content }) => content)).toEqual([west, north]);
    expect(readAll(files).runs.map(({ recording: { snapshot } }) => (snapshot as { sharedState: { turnNumber: number } }).sharedState.turnNumber)).toEqual([1, 2, 2]);
    expect(await resultsOf(files, north, '41250', [east], [east, west], [], undefined)).toEqual(Array.from({ length: 4 }, () => 'not tested'));
    expect(beforeOf(files, north)).toEqual([undefined]);
  });
});

describe('talk gives every talk a name of its own', () => {
  const shortening = () => agentOf((agent) => agent.window(slidingWindow({ maxMessages: 4, keepRecentTurns: 2 } as never)));
  it('so every turn is known, also when the agent has taken the first ones out', async () => {
    const { runs } = await hold({ agent: shortening() as never, person: script([east, west, again, north]) });
    expect(JSON.stringify(runs[3])).toContain('[dropped history');
    expect(await resultsOf(runs, north, '41250', undefined, [east, west, again], [again], [])).toEqual(['right', 'right', 'not tested', 'not tested']);
  });
  it('and two talks of one agent with a memory stay apart', async () => {
    const agent = agentOf((one) => one.memory(messages(new InMemoryStore())));
    const [first, second] = [await hold({ agent: agent as never, person: script([east]) }), await hold({ agent: agent as never, person: script([west, north]) })];
    expect(beforeOf([...second.runs, ...first.runs], west)).toEqual([]);
    expect(beforeOf([...first.runs, ...second.runs], north)).toEqual([{ question: west, answer: 'It is at 72604.' }]);
    expect(JSON.stringify(second.runs)).not.toContain(east);
  });
});

describe('an agent that searches documents', () => {
  it('is judged like any other, and a document is no memory of a conversation', async () => {
    const [store, embedder] = [new InMemoryStore(), mockEmbedder()];
    await indexDocuments(store, embedder, [{ id: 'd', content: 'How hot is it? East and West are read every day.' }]);
    const searching = () => agentOf((agent) => agent.rag(defineRAG({ id: 'docs', store, embedder, threshold: 0 })));
    const files = await talk(searching(), [east, west]);
    expect(JSON.stringify(files[0])).toContain('are read every day');
    expect(await resultsOf(files, east, '38115', undefined, [])).toEqual(['right', 'right']);
    expect(await resultsOf(files, west, '72604', undefined, [east], [])).toEqual(['right', 'right', 'not tested']);
  });
});

describe('what AgentFootprint writes in the place of the person', () => {
  it('is no question, when the steps are used up', async () => {
    const files = await talk(agentOf((agent) => agent, { maxIterations: 1 }), [east, west]);
    expect(JSON.stringify(files[1])).toContain('[budget exhausted');
    expect(beforeOf([files[1]], west)!.map((one) => one?.question)).toEqual([east]);
    expect(casesFrom(files).map(({ question, after }) => [question, after])).toEqual([[east, undefined], [west, [east]]]);
  });
  it('is no question, when an answer was refused and tried again, before or in this turn', async () => {
    const answers = ({ messages }: { readonly messages: readonly Message[] }) => (messages.at(-1)!.content.startsWith('[schema check') ? `{"heat":"${messages.filter(own).length === 1 ? heat['East']! : heat['West']!}"}` : 'no JSON');
    const schema = { description: 'd', parse: (value: unknown) => { if (typeof value !== 'object' || value === null || !('heat' in value)) throw new Error('heat is missing'); return value; } };
    const files = await talk(agentOf((agent) => agent.outputSchema(schema as never, { retries: 1 } as never), {}, answers), [east, west]);
    expect(JSON.stringify(files[1])).toContain('[schema check');
    expect(beforeOf([files[1]], west)).toEqual([{ question: east, answer: '{"heat":"38115"}' }]);
    expect(await resultsOf(files, west, '72604', undefined, [east], [])).toEqual(['right', 'right', 'not tested']);
  });
});

describe('a memory that keeps only facts', () => {
  const facts = () => agentOf((agent) => agent.memory(defineMemory({ id: 'f', type: MEMORY_TYPES.SEMANTIC, strategy: { kind: 'extract', extractor: 'pattern' }, store: new InMemoryStore() } as never)));
  it('does not count a turn in which there was nothing to keep, so nobody knows which came first', async () => {
    const files = await talk(facts(), [east, west], 's');
    expect([east, west].map((one) => beforeOf(files, one))).toEqual([[undefined], [undefined]]);
    expect(await resultsOf(files, west, '72604', [], [east], undefined)).toEqual(['not tested', 'not tested', 'not tested']);
  });
  it('nor do two later turns with the same number say anything', async () => {
    const files = await talk(facts(), [`My name is Ana. ${east}`, west, north], 's');
    expect(await resultsOf(files, north, '41250', [`My name is Ana. ${east}`], undefined)).toEqual(['not tested', 'not tested']);
  });
  it('is no trouble for one question by itself', async () => expect(await resultsOf(await talk(facts(), [east], 's'), east, '38115', [], undefined)).toEqual(['right', 'right']));
});

it('does not take a question for the first one when the agent read what another agent had kept', async () => {
  const store = new InMemoryStore();
  await talk(agentOf((agent) => agent.memory(messages(store))), [east], 's');
  const files = await talk(agentOf((agent) => agent.memory(messages(store, { readOnly: true }))), [west], 's');
  expect(JSON.stringify(files)).toContain('How hot is East?');
  expect(await resultsOf(files, west, '72604', [], undefined)).toEqual(['not tested', 'not tested']);
});

it('does not take a question that crashed for the turn that another question got after it', async () => {
  const crashing = (asked: { readonly messages: readonly Message[] }) => { if (asked.messages.some((one) => own(one) && one.content === again)) throw new Error('no power'); return respond(asked); };
  const files = await talk(agentOf((agent) => agent.memory(messages(new InMemoryStore())), {}, crashing), [again, east, west], 's');
  expect(beforeOf(files, west)).toEqual([{ question: east, answer: 'It is at 38115.' }]);
  expect(beforeOf([files[0], files[2]], west)).toEqual([undefined]);
});
