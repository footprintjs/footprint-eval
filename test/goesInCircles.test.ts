/** Runs that go in circles until they are stopped, on runs AgentFootprint really recorded. A version must not look cheap by the runs that are left. */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { changesText, compareVersions, evaluate, evaluationText } from '../src/index.js';
import { provider } from './support/paying.js';

const cases = ['east', 'west', 'south'].map((id) => ({ id, question: `How hot is it in the ${id}?`, expect: { says: ['5'] } }));
const read = defineTool({ name: 'read', description: 'Reads the heat.', inputSchema: { type: 'object', properties: {} }, execute: () => 'It is 5 degrees.' } as never);
const usage = { input: 1000, output: 100 };
/** Every question five times. The agent reads so often before it answers, and is stopped at its limit of 20 steps. */
const version = async (times: (round: number) => number): Promise<readonly unknown[]> =>
  Promise.all(cases.flatMap(({ question }) => Array.from({ length: 5 }, (_, round) => {
    const replies = [...Array.from({ length: times(round) }, (_, at) => ({ content: '', usage, toolCalls: [{ id: `c${String(at)}`, name: 'read', args: {} }] })), { content: 'It is 5.', usage }];
    return saved(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies } as never), model: 'cheap', maxIterations: 20 }).system('Answer.').tool(read).build(), question);
  })));
const numbers = { price: { cheap: { input: 1, output: 5 } } };
const circles = 99;

it('shows what the stopped runs had taken, whatever the others say', async () => {
  const [before, some, many, once] = [await version(() => 3), await version((round) => (round === 0 ? circles : 1)), await version((round) => (round < 3 ? circles : 3)), await version(() => 1)];
  const said = async (after: readonly unknown[]) => changesText(await compareVersions({ cases, before, after, numbers }));
  expect(await said(once)).toMatch(/fewer model calls \(4 before, 2 now\); [^\n]*cheaper \(0\.006 dollars before, 0\.003 dollars now\)/);
  // One run in five goes in circles: 21 calls, and 2 in each of the others.
  const one = await said(some);
  expect(one).toMatch(/fewer model calls in 3 of 3 questions \(4 before, 5\.8 now\); [^\n]*cheaper in 3 of 3 questions \(0\.006 dollars before, 0\.0087 dollars now\)/);
  expect(one).toMatch(/0\.006 dollars a run, 0\.09 dollars together[^]*0\.0087 dollars a run, 0\.131 dollars together/);
  // Three runs in five do, and the others take the same as before.
  const three = await said(many);
  expect(three).toMatch(/Clearly different in the new version: [^\n]*more model calls \(4 before, 14\.2 now\); [^\n]*more expensive \(0\.006 dollars before, 0\.0213 dollars now\)/);
  expect(three).not.toMatch(/About the same: [^\n]*(calls|tokens|cost)/);
  const text = evaluationText(await evaluate({ cases, runs: many, numbers }));
  expect(text).toContain('- In 9 runs the agent was stopped before it was done, and nobody knows what the rest would have taken');
}, 60_000);

it('does not guess how a connection of your own counts what came out of its cache', async () => {
  const counted = async (more: object) => {
    const inner = provider();
    const own = { name: 'my-openai', complete: async (request: Parameters<typeof inner.complete>[0]) => ({ ...(await inner.complete(request)), usage: { input: 10_000, output: 90, cacheRead: 8000, ...more } }) };
    const run = await saved(Agent.create({ provider: own, model: 'gpt-x' }).system('Answer.').build(), cases[0]!.question);
    return (await evaluate({ cases, runs: [run], numbers: { price: { 'gpt-x': { input: 1, output: 5, cacheRead: 0.1 } } } })).numbers!;
  };
  expect(await counted({})).toMatchObject({ dollars: { isAll: false }, notKnown: [{ what: expect.stringMatching(/nobody can tell whether the input holds it too .*`inputBasis`/) }] });
  expect(await counted({})).not.toHaveProperty('tokens');
  expect(await counted({ inputBasis: 'total' })).toMatchObject({ tokens: 10_090, dollars: { perRun: expect.closeTo(0.00325, 12), isAll: true }, notKnown: [] });
  expect(await counted({ inputBasis: 'fresh' })).toMatchObject({ tokens: 18_090 });
});
