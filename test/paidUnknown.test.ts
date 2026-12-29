/** Runs whose cost nobody knows, on runs AgentFootprint really recorded. They must not make their version look cheap, and nothing may be counted twice. */
import { Agent, defineTool } from 'agentfootprint';
import { gemini, mock, wrapProvider } from 'agentfootprint/providers';
import { fallbackProvider } from 'agentfootprint/resilience';
import { expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { compareVersions, changesText } from '../src/index.js';
import { numbersIn, provider, record } from './support/paying.js';

type Google = NonNullable<NonNullable<Parameters<typeof gemini>[0]>['_client']>;
/** Google counts what came out of its cache inside of what it read. */
function google() {
  const reply = { candidates: [{ content: { parts: [{ text: 'It is here.' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10_000, cachedContentTokenCount: 8000, candidatesTokenCount: 90 } };
  return gemini({ _client: { models: { generateContent: async () => reply, generateContentStream: async () => (async function* () { yield reply; })() } } as unknown as Google });
}
it('counts what came out of Google’s cache once, and not at all when the connection has another name', async () => {
  expect((await numbersIn(await record(google()))).tokens).toBe(10_090);
  for (const renamed of [fallbackProvider({ name: 'main' }, google(), provider()), wrapProvider(google(), { name: 'measured' })]) {
    const run = await saved(Agent.create({ provider: renamed, model: 'gemini-x' }).system('Answer.').build(), 'Where is it?');
    const { tokens, notKnown } = await numbersIn(run);
    expect([tokens, notKnown.map(({ what }) => what)]).toEqual([undefined, expect.arrayContaining([expect.stringContaining('went through a cache')])]);
  }
});

const east = [{ id: 'east', question: 'How hot is it in the east?', expect: { says: ['5'] } }];
const read = defineTool({ name: 'read', description: 'Reads the heat.', inputSchema: { type: 'object', properties: {} }, execute: () => 'It is 5 degrees. '.repeat(60) } as never);
/** An agent that reads so often before it answers. With `shortens`, a model without counts sums up what became too long. */
function reads(times: number, shortens = false) {
  const usage = { input: 1000, output: 100 };
  const replies = [...Array.from({ length: times }, (_, at) => ({ content: '', usage, toolCalls: [{ id: `c${String(at)}`, name: 'read', args: {} }] })), { content: 'It is 5.', usage }];
  const agent = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies } as never), model: 'cheap', maxIterations: 12 }).system('Answer.').tool(read);
  return (shortens ? agent.compaction({ thresholdTokens: 300, keepRecentTurns: 1, summarizer: mock({ thinkingMs: 0, reply: 'It is 5.' } as never), model: 'cheap' } as never) : agent).build();
}
it('does not say "cheaper" of a version whose long runs have a cost that nobody knows', async () => {
  const five = async (agentOf: (round: number) => ReturnType<typeof reads>) => Promise.all(Array.from({ length: 6 }, (_, round) => saved(agentOf(round), east[0]!.question)));
  const [before, quick, mixed] = [await five(() => reads(3)), await five(() => reads(1)), await five((round) => (round < 2 ? reads(1, true) : reads(6, true)))];
  const text = async (after: readonly unknown[]) => changesText(await compareVersions({ cases: east, before, after, numbers: { price: { cheap: { input: 1, output: 5 } } } }));
  expect(await text(quick)).toMatch(/Clearly different in the new version: [^\n]*fewer tokens [^\n]*cheaper/);
  const said = await text(mixed);
  expect(said).not.toMatch(/fewer|cheaper/);
  expect(said).toMatch(/Cannot be compared: [^\n]*tokens; cost/);
  expect(said).toMatch(/Cost of a run not known, at least [\d.]+ dollars together/);
}, 30_000);
