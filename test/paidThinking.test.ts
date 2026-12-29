/** A model that thinks beside its answer: AgentFootprint's own way to ask Gemini, with a pretended Google. */
import { Agent } from 'agentfootprint';
import { defineMemory, InMemoryStore, MEMORY_STRATEGIES, MEMORY_TYPES } from 'agentfootprint/memory';
import { gemini } from 'agentfootprint/providers';
import { expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { compareVersions, evaluate, type Prices } from '../src/index.js';
import { cases, provider, question, record } from './support/paying.js';

type Google = NonNullable<NonNullable<Parameters<typeof gemini>[0]>['_client']>;
function thinking(thought: number, written = 90) {
  const reply = { candidates: [{ content: { parts: [{ text: 'It is here.' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: written, thoughtsTokenCount: thought } };
  return gemini({ _client: { models: { generateContent: async () => reply, generateContentStream: async () => (async function* () { yield reply; })() } } as unknown as Google });
}
const price = { cheap: { input: 1, output: 5, thinking: 5 }, 'gemini-x': { input: 1, output: 5, thinking: 5 } };

it('counts what was thought, so more of it are more tokens although less was written', async () => {
  const five = async (thought: number, written: number) => Promise.all(Array.from({ length: 5 }, () => record(thinking(thought, written))));
  const { numbers, before, after } = await compareVersions({ cases, before: await five(0, 100), after: await five(3000, 90), numbers: { price } });
  expect([before.numbers!.tokens, after.numbers!.tokens]).toEqual([1100, 4090]);
  expect(numbers!.filter(({ change }) => change !== 'same' && change !== 'not known').filter(({ what }) => what !== 'seconds')).toMatchObject([{ what: 'tokens', change: 'more', mayBeChance: false }, { what: 'dollars', change: 'more', mayBeChance: false }]);
});
/** Six turns with a memory that this model shortens. */
async function summed(model: string, prices: Prices = price) {
  const memory = defineMemory({ id: 'talk', type: MEMORY_TYPES.EPISODIC, strategy: { kind: MEMORY_STRATEGIES.SUMMARIZE, recent: 1, size: 4, llm: thinking(500), model }, store: new InMemoryStore() });
  const agent = Agent.create({ provider: provider(Array.from({ length: 9 }, () => 'It is here. '.repeat(40))), model: 'cheap' }).system('Answer.').memory(memory).build();
  const run = agent.run.bind(agent);
  agent.run = ((input: { message: string }) => run({ ...input, identity: { conversationId: 'c' } })) as typeof agent.run;
  const runs: unknown[] = [];
  for (let at = 0; at < 6; at++) runs.push(await saved(agent, question));
  return (await evaluate({ cases, runs, numbers: { price: prices } })).numbers;
}
it('knows the cost of a summary by a model that thinks for nothing', async () => {
  const { dollars, notKnown } = (await summed('cheap', { cheap: { ...price.cheap, thinking: 0 } }))!;
  expect([dollars!.isAll, notKnown]).toEqual([true, []]);
});
it.each([
  ['Gemini, whose thinking is counted beside the output', 'gemini-x', 'a model call has no token counts'],
  ['one whose price names thinking', 'cheap', 'how much cheap thought for a summary is not recorded'],
])('does not know the cost of a summary for a memory by %s', async (_, model, what) => {
  const numbers = await summed(model);
  const helped = numbers!.runs.filter(({ steps }) => steps.some((step) => step.kind === 'model' && step.helps === 'memory'));
  expect(helped.length).toBeGreaterThan(0);
  for (const one of helped) expect(one).toMatchObject({ modelCalls: 2, spent: { isAll: false }, notKnown: [what] });
});
