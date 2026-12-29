/** Runs that go in circles until they are stopped, and runs that crash, on runs AgentFootprint really recorded. A version must not look cheap, or like the other one, by the runs that are left. */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { dataOf } from '../src/dashboard/data.js';
import { changesText, compareVersions, evaluate, evaluationText } from '../src/index.js';
import { provider } from './support/paying.js';

const cases = ['east', 'west', 'south'].map((id) => ({ id, question: `How hot is it in the ${id}?`, expect: { says: ['5'] } }));
const read = defineTool({ name: 'read', description: 'Reads the heat.', inputSchema: { type: 'object', properties: {} }, execute: () => 'It is 5 degrees.' } as never);
const usage = { input: 1000, output: 100 };
/** Every question five times. The agent reads so often before it answers, and is stopped at its limit of 20 steps, or at another one. With `crash` its model fails at once, and with `late` after three times. */
const version = async (times: (round: number, id: string) => number, maxIterations = 20): Promise<readonly unknown[]> =>
  Promise.all(cases.flatMap(({ id, question }) => Array.from({ length: 5 }, (_, round) => {
    const often = times(round, id);
    let asked = 0;
    const respond = () => {
      if (often === crash || (often === late && asked === 3)) throw new Error('no power');
      return asked++ < often || often === late ? { content: '', usage, toolCalls: [{ id: `c${String(asked)}`, name: 'read', args: {} }] } : { content: 'It is 5.', usage };
    };
    return saved(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond } as never), model: 'cheap', maxIterations }).system('Answer.').tool(read).build(), question);
  })));
const numbers = { price: { cheap: { input: 1, output: 5 } } };
const [circles, crash, late] = [99, -1, -2];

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

it('shows on the page what every stopped or crashed run had taken at least', async () => {
  const runs = await version((round) => [circles, crash, late, 1, 1][round]!);
  const { versions: [{ rows }] } = dataOf({ versions: [{ name: 'One', evaluation: await evaluate({ cases, runs, numbers }) }] }) as unknown as { versions: [{ rows: unknown }] };
  const said = [...JSON.stringify(rows).matchAll(/"sum":"([^"]*)"/g)].map(([, sum]) => sum!.replace(/[\d.]+ s,/, 'S,'));
  expect(said).toHaveLength(15);
  // The stopped agent asked for a twentieth look, and did not get it.
  expect(new Set(said.map((one) => one.replace(/, [^,]*dollars|, cost not known/, '')))).toEqual(new Set(['at least S, at least 21 model calls, 19 tool calls', 'at least S, at least 1 model call, 0 tool calls', 'at least S, at least 4 model calls, 3 tool calls', 'S, 2 model calls, 1 tool call']));
}, 60_000);

it('does not call it the same when a version repairs a question that crashed before, or breaks one', async () => {
  const [broken, repaired] = [await version((_, id) => (id === 'east' ? crash : 3)), await version((_, id) => (id === 'east' ? 18 : 3))];
  const said = async (before: readonly unknown[], after: readonly unknown[]) => changesText(await compareVersions({ cases, before, after, numbers }));
  const left = ', without 1 question of which a version has no finished run';
  for (const text of [await said(broken, repaired), await said(repaired, broken)]) expect(text).toMatch(new RegExp(`About the same${left}: [^\\n]*model calls; tool calls; tokens; cost`));
  const cheaper = await version((_, id) => (id === 'east' ? 18 : 1));
  // Nobody knows what the old version would have taken for the question it never answered, so this is not clear either.
  expect(await said(broken, cheaper)).toMatch(new RegExp(`Different, but may be chance${left}: [^\\n]*cost \\(0\\.006 dollars before, 0\\.003 dollars now\\)`));
  expect(await said(repaired, cheaper)).not.toContain('without');
}, 60_000);

it('says so too when only one version was asked a question, or stopped before it was done', async () => {
  const left = ', without 1 question of which a version has no finished run: ';
  const [three, more, stopped] = [await version(() => 3), await version((_, id) => (id === 'east' ? 18 : 3)), await version((_, id) => (id === 'east' ? circles : 3))];
  const isEast = (file: unknown): boolean => JSON.stringify(file).includes(cases[0]!.question);
  const said = async (before: readonly unknown[], after: readonly unknown[]) => changesText(await compareVersions({ cases, before, after, numbers }));
  for (const text of [await said(three.filter((file) => !isEast(file)), more), await said(more, three.filter((file) => !isEast(file)))]) expect(text).toMatch(new RegExp(`About the same${left}[^\\n]*model calls; tool calls; tokens; cost`));
  // Stopped at 20 steps, that is more than usual, so it is counted and not left out.
  expect(await said(three, stopped)).not.toContain('without');
  // Fewer than usual: nobody knows what the rest would have taken, although the agent gave a last answer.
  expect(await said(await version((_, id) => (id === 'east' ? 30 : 3), 40), stopped)).toContain(left);
}, 60_000);

it('says nothing about a version that never answered, unless it is clear all the same', async () => {
  const [before, after] = [await version(() => 3), await version(() => late)];
  const text = changesText(await compareVersions({ cases, before, after, numbers }));
  // Only the clock can say something clear here, when this computer was busy.
  expect(text).toMatch(/Cannot be compared: (time; )?model calls; tool calls; tokens; cost/);
  expect(text).not.toContain('About the same');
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
