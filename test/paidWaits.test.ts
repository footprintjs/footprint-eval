/** Runs that wait for a person, go on after that, or break off. The state of such a run can have forgotten what was paid for before. */
import { Agent, askHuman, defineTool, type LLMProvider } from 'agentfootprint';
import type { Classifier } from 'agentfootprint/classify';
import { defineSkill } from 'agentfootprint/context';
import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';
import { mock } from 'agentfootprint/providers';
import { classifierScorer, skillGraph, type EntryScorer } from 'agentfootprint/skill-graph';
import { describe, expect, it } from 'vitest';

import { numbersIn, question, usage } from './support/paying.js';

const nothing = { type: 'object', properties: {} } as const;
const ask = defineTool({ name: 'ask', description: 'Asks a person', inputSchema: nothing, execute: () => askHuman({ question: 'May I?' }) });
const find = defineTool({ name: 'find', description: 'Finds it', inputSchema: nothing, execute: () => 'here '.repeat(200) });
/** Calls these tools one after the other, and then answers or breaks down. */
function calling(tools: readonly string[], breaks = false): LLMProvider {
  const replies = [...tools.map((name, at) => ({ toolCalls: [{ id: String(at), name, args: {} }], usage })), { content: 'It is here.', usage }];
  const inner = mock({ thinkingMs: 0, chunkDelayMs: 0, replies });
  let asked = 0;
  return { name: 'mock', complete: async (request) => { if (asked++ >= tools.length && breaks) throw new Error('gone'); return inner.complete(request); } };
}
type Mode = 'dynamic' | 'dynamic-whole-pass';
const agentOf = (provider: LLMProvider, reactMode: Mode = 'dynamic') => Agent.create({ provider, model: 'cheap', reactMode, maxIterations: 9 }).system('Use the tools.').tool(ask).tool(find);
type Built = ReturnType<ReturnType<typeof agentOf>['build']>;

/** Records a run until it waits, ends or breaks off. With an answer it goes on after the wait, which takes so many milliseconds. */
async function numbersOf(agent: Built, answer?: string, wait = 0) {
  const recorder = recordRun(agent as unknown as Parameters<typeof recordRun>[0]);
  const ids: string[] = [];
  agent.on('agentfootprint.agent.run_configured', ({ meta }) => ids.push(meta.runId));
  const first = await agent.run({ message: question }).catch(() => undefined);
  if (wait > 0) await new Promise((go) => setTimeout(go, wait));
  if (answer !== undefined && typeof first === 'object' && 'checkpoint' in first) await agent.resume(first.checkpoint, answer).catch(() => undefined);
  const recording = JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true, runId: ids.at(-1)! } }))) as unknown;
  recorder.stop();
  return numbersIn(recording);
}
const whyIn = ({ notKnown }: Awaited<ReturnType<typeof numbersOf>>) => notKnown.map(({ what }) => what);
const paid = () => {
  const own = { asked: 0, name: 'paid', classify: (async ({ questions }) => {
    own.asked++;
    const first = (criteria: object) => ({ type: 'choice', choice: Object.keys(criteria)[0], probabilities: Object.fromEntries(Object.keys(criteria).map((key, at) => [key, at === 0 ? 0.9 : 0.01])), confidence: 0.9 });
    return { model: 'dear', latencyMs: 1, answers: Object.fromEntries(Object.entries(questions).map(([id, one]) => [id, one.type === 'choice' ? first(one.criteria) : { type: 'noul', noul: 0.9, confidence: 0.9 }])) };
  }) as Classifier['classify'] };
  return own;
};

it('counts the time that a run waited for a person, also when it breaks off or waits again after that', async () => {
  for (const [tools, breaks] of [[['ask'], false], [['ask'], true], [['ask', 'ask'], false]] as const) {
    const { seconds, atLeast } = (await numbersOf(agentOf(calling(tools, breaks)).build(), 'yes', 200)).runs[0]!;
    expect(seconds === undefined).toBe(breaks || tools.length > 1);
    // A timer may ring a moment too early.
    expect(seconds ?? atLeast?.seconds).toBeGreaterThan(0.195);
  }
});

describe('a skill that was chosen before the agent waited for a person', () => {
  const skill = (id: string) => defineSkill({ id, description: `Answers about ${id}`, body: `Answer about ${id}.` });
  const map = () => skillGraph().entry(skill('places')).entry(skill('people'));
  const waiting = () => agentOf(calling(['ask']));
  it('was still chosen by a classifier when the agent goes on', async () => {
    const classifier = paid();
    const numbers = await numbersOf(waiting().skillGraph(map().entryBy(classifierScorer(classifier)).build()).build(), 'yes');
    expect(classifier.asked).toBe(1);
    expect(numbers).toMatchObject({ modelCalls: 2, dollars: { isAll: false }, notKnown: [{ what: 'a classifier was asked which skill fits, and its cost is not known' }] });
    expect(numbers.dollars).not.toHaveProperty('perRun');
  });
  it('is not recorded any more when the way to choose it broke down', async () => {
    const broken: EntryScorer = { name: 'my-own', score: async () => { throw new Error('no'); } };
    const numbers = await numbersOf(waiting().skillGraph(map().entryBy(broken).build()).build(), 'yes');
    expect(whyIn(numbers)).toEqual(['the agent waited for a person, and how its skill was chosen before that is not recorded']);
    expect(numbers).not.toHaveProperty('modelCalls');
  });
  it('costs nothing when the agent has none', async () => expect(await numbersOf(waiting().build(), 'yes')).toMatchObject({ modelCalls: 2, dollars: { isAll: true }, notKnown: [] }));
});

describe.each(['dynamic', 'dynamic-whole-pass'] as const)('a run in the mode %s', (mode) => {
  it.each([['waits', ['ask'], false], ['breaks off', ['find'], true]] as const)('that %s still says that a classifier chose the tools', async (_, tools, breaks) => {
    const classifier = paid();
    const numbers = await numbersOf(agentOf(calling(tools, breaks), mode).toolChoice({ classifier }).build());
    expect(classifier.asked).toBeGreaterThan(0);
    expect(whyIn(numbers)).toContain('a classifier was asked which tool fits, and its cost is not known');
  });

  const four = ['find', 'find', 'find', 'find'];
  const summary = (how: 'works' | 'breaks down' | 'has no counts') => {
    const own = { asked: 0, name: 'mock', complete: (async () => {
      own.asked++;
      if (how === 'breaks down') throw new Error('no');
      return { content: 'Short.', toolCalls: [], stopReason: 'stop', ...(how === 'works' && { usage }) };
    }) as unknown as LLMProvider['complete'] };
    return own;
  };
  const shortened = (summarizer: LLMProvider, provider: LLMProvider) => agentOf(provider, mode).compaction({ thresholdTokens: 50, keepRecentTurns: 1, summarizer, model: 'dear' }).build();
  it.each(['works', 'breaks down', 'has no counts'] as const)('counts every summary of a long conversation, when it %s', async (how) => {
    const summarizer = summary(how);
    const numbers = await numbersOf(shortened(summarizer, calling(four)));
    expect(summarizer.asked).toBe(3);
    expect(numbers).toMatchObject({ modelCalls: 8, dollars: { isAll: false }, notKnown: [{ what: 'a summary of the conversation was asked for, and its tokens are not among the steps' }] });
    expect(numbers).not.toHaveProperty('tokens');
  });
  it('does not call the cost known when it waits right after its first summary', async () => {
    const summarizer = summary('breaks down');
    const numbers = await numbersOf(shortened(summarizer, calling(['find', 'find', 'ask'])));
    expect(summarizer.asked).toBe(1);
    expect(numbers.dollars).toMatchObject({ isAll: false });
    expect(whyIn(numbers)).toContain(mode === 'dynamic' ? 'a summary of the conversation was asked for, and its tokens are not among the steps' : 'the agent shortens long conversations, and the round in which it broke off is not recorded');
  });
});
