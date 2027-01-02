/** What whole flowcharts took, and what a recording does not tell about the agents inside them. */
import { slidingWindow, summarizeOldest } from 'agentfootprint';
import { InMemoryStore, MEMORY_STRATEGIES, MEMORY_TYPES, defineMemory, flowchartAsMemory } from 'agentfootprint/memory';
import { mock } from 'agentfootprint/providers';
import { flowChart } from 'footprintjs';
import { expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { numbersOf } from '../src/numbers/index.js';
import { readAll } from '../src/recording/index.js';
import { agentThat, callThat, inARow, looks, ownSteps, sideBySide, type Build } from './support/wholeFlowcharts.js';

const question = 'When does it open?';
const tookBy = async (chart: Parameters<typeof saved>[0]) => numbersOf(readAll([await saved(chart, question)]).runs, { m: { input: 1, output: 1 } }).runs[0]!;

it('counts the calls of all agents inside, and takes the time of the whole flowchart, not the sum of theirs', async () => {
  const { runs: [run] } = readAll([await saved(sideBySide(agentThat('At 7.', { takes: 20 }), agentThat('At 8.', { takes: 20 })), question)]);
  // As if the two had needed 300 milliseconds, whatever this computer needed.
  const took = numbersOf([{ ...run!, flowchart: { ...run!.flowchart!, milliseconds: 300 } }], { m: { input: 1, output: 1 } }).runs[0]!;
  expect(run!.flowchart!.milliseconds).toBeGreaterThanOrEqual(19);
  // Every call reads 10 tokens and writes 5, for a dollar per million.
  expect(took).toMatchObject({ seconds: 0.3, modelCalls: 4, toolCalls: 2, tokens: 60, notKnown: [] });
  expect(took.dollars).toBeCloseTo(0.00006, 10);
});
it('gives no numbers for one that did not do all of its work', async () => {
  const stopped = await tookBy(inARow(agentThat('', { maxIterations: 2, replies: [looks, looks, looks, looks] }), callThat('At 8.')));
  expect(stopped.notKnown).toEqual(['an agent inside was stopped before it was done, and nobody knows what the rest would have taken']);
  expect(stopped).not.toHaveProperty('seconds');
  const failed = await tookBy(inARow(agentThat('At 8.'), agentThat('', { replies: [] })));
  expect(failed.notKnown[0]).toBe('there is no answer, and nobody knows what the rest would have taken');
});
it('does not say that your own steps asked no model, because only you can know that', async () => {
  const took = await tookBy(ownSteps('At 8.'));
  expect(took).toMatchObject({ toolCalls: 0, notKnown: ['no model call is recorded'] });
  expect(took).not.toHaveProperty('modelCalls');
});

const note = flowChart<{ formatted: object[] }>('Pick', (scope) => { scope.formatted = [{ role: 'system', content: 'a note' }]; }, 'pick').build();
const store = defineMemory({ id: 'talk', type: MEMORY_TYPES.EPISODIC, strategy: { kind: MEMORY_STRATEGIES.WINDOW, size: 5 }, store: new InMemoryStore() } as never);
const long = { replies: [looks, looks, looks, looks, looks, { content: 'At 8.' }] };
it.each<[string, Build, readonly string[]]>([
  ['a memory of your own', { adds: (agent) => agent.memory(flowchartAsMemory({ id: 'notes', name: 'mine', read: note } as never)) }, ['the agent has a memory of your own, and it is not recorded whether a model was paid for that']],
  ['a memory of AgentFootprint', { adds: (agent) => agent.memory(store) }, []],
  ['a window of AgentFootprint that has work to do', { ...long, adds: (agent) => agent.window(slidingWindow({ keepRecentTurns: 1 })) }, []],
  ['a window of AgentFootprint that has nothing to do', { adds: (agent) => agent.window(slidingWindow({ keepRecentTurns: 50 })) }, []],
  ['a window of your own', { ...long, adds: (agent) => agent.window({ name: 'mine', plan: () => undefined } as never) }, ['the conversation is shortened in a way of your own, and it is not recorded whether a model was paid for that']],
  ['a summary by a model', { ...long, adds: (agent) => agent.window(summarizeOldest({ keepRecentTurns: 1, thresholdTokens: 1, summarizer: mock({ thinkingMs: 0, chunkDelayMs: 0, reply: 'x' }), model: 'm' } as never)) }, ['a summary of the conversation was asked for, and its tokens are not among the steps']],
])('asks every agent inside what it was built with: %s', async (_, build, notKnown) => {
  expect((await tookBy(inARow(agentThat('At 8.', build), callThat('At 8.')))).notKnown).toEqual(notKnown);
  expect((await tookBy(agentThat('At 8.', build))).notKnown).toEqual(notKnown);
});
