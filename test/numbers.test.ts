/** What runs took, on runs AgentFootprint really recorded. */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it, vi } from 'vitest';

import { saved } from '../examples/saved.js';
import { cases as sites, runsOf } from '../examples/siteAgent.js';
import { changesText, compareVersions, evaluate, evaluationText, type Prices } from '../src/index.js';

const cases = ['a', 'b', 'c'].map((id) => ({ id, question: `Where is ${id}?`, expect: { says: ['here'], uses: ['find'] } }));
const usage = { input: 100, output: 20, cacheRead: 1000, cacheWrite: 10, inputBasis: 'fresh' as const };
const price: Prices = { scripted: { input: 1, output: 5, cacheRead: 0.1, cacheWrite: 1.25 } };
const perCall = (100 + 20 * 5 + 1000 * 0.1 + 10 * 1.25) / 1e6;

/** Five runs of every question. `looks` is how often the agent asks its tool. */
async function record(looks: number): Promise<readonly unknown[]> {
  const find = defineTool({ name: 'find', description: 'Find it', inputSchema: { type: 'object', properties: { what: { type: 'string' } } }, execute: () => 'here' });
  const runs: unknown[] = [];
  for (const { id, question } of Array.from({ length: 5 }, () => cases).flat()) {
    const provider = mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [...Array.from({ length: looks }, (_, at) => ({ toolCalls: [{ id: `c${String(at)}`, name: 'find', args: { what: id } }], usage })), { content: `${id} is here.`, usage }] });
    runs.push(await saved(Agent.create({ provider, model: 'scripted' }).system('Use the tool.').tool(find).build(), question));
  }
  return runs;
}
/** The same runs, but every time in them is this many times as long, plus a little that differs from run to run. */
const paced = (runs: readonly unknown[], times: number, shift = 0): readonly unknown[] =>
  runs.map((run, at) => JSON.parse(JSON.stringify(run, (key, value: unknown) => (key === 'durationMs' ? times * (1000 + ((at * 7 + shift) % 5) * 10) : value))));
const [once, thrice] = [await record(1), await record(3)];

describe('evaluate with numbers', () => {
  it('counts what the recorder wrote down: calls, tokens, dollars and every step', async () => {
    const { numbers } = await evaluate({ cases, runs: once, numbers: { price } });
    expect(numbers).toMatchObject({ modelCalls: 2, toolCalls: 1, tokens: 2 * 1130, notKnown: [] });
    expect(numbers!.seconds!.middle).toBeGreaterThan(0);
    expect(numbers!.dollars).toEqual({ perRun: expect.closeTo(2 * perCall, 12), together: expect.closeTo(30 * perCall, 12), isAll: true });
    expect(numbers!.runs).toHaveLength(15);
    expect(numbers!.runs[0]!.steps).toMatchObject([{ kind: 'model', model: 'scripted' }, { kind: 'tool', tool: 'find', input: { what: 'a' }, end: 'worked' }, { kind: 'model' }]);
  });

  it('says "not known" about a recording without token counts, and never 0', async () => {
    // The pretended model of this example counts no words when it only asks for a tool.
    const evaluation = await evaluate({ cases: sites, runs: await runsOf('good'), numbers: { price } });
    expect(evaluation.numbers).toMatchObject({ modelCalls: 2, toolCalls: 1, notKnown: [{ what: 'a model call has no token counts', runs: 5 }] });
    expect(evaluation.numbers!.tokens).toBeUndefined();
    expect(evaluation.numbers!.dollars!.perRun).toBeUndefined();
    expect(evaluationText(evaluation)).toMatch(/tokens not known\. Cost of a run not known, at least [\d.]+ dollars together\n- In 5 runs a model call has no token counts/);
  });

  it('counts only runs that ask one of the questions', async () => expect((await evaluate({ cases: cases.slice(0, 1), runs: once, numbers: true })).numbers!.runs).toHaveLength(5));

  it('changes nothing else, and nobody notices it who does not ask for it', async () => {
    const [without, off, on] = [await evaluate({ cases, runs: once }), await evaluate({ cases, runs: once, numbers: false }), await evaluate({ cases, runs: once, numbers: true })];
    expect(Object.keys(without)).not.toContain('numbers');
    const { numbers: _, ...rest } = on;
    expect([JSON.stringify(off), JSON.stringify(rest)]).toEqual([JSON.stringify(without), JSON.stringify(without)]);
    expect(evaluationText(without)).not.toContain('What it took');
  });

  it('refuses a wrong price before a strategy is asked, because that may cost money', async () => {
    const judge = vi.fn(() => ({ verdict: 'good' as const, why: 'x' }));
    const wrong = { cases, strategies: [{ name: 'paid', judge }], numbers: { price: { scripted: { input: -1, output: 5 } } } };
    await expect(evaluate({ ...wrong, runs: once })).rejects.toThrow('0 or more');
    for (const numbers of [null, 1, 'yes']) await expect(evaluate({ cases, runs: once, numbers: numbers as never })).rejects.toThrow('numbers must be true, or { price }');
    await expect(compareVersions({ ...wrong, before: once, after: once })).rejects.toThrow('0 or more');
    expect(judge).not.toHaveBeenCalled();
  });
});

describe('compareVersions with numbers', () => {
  const compared = async (before: readonly unknown[], after: readonly unknown[]) => compareVersions({ cases, before, after, numbers: { price } });
  const clear = ({ numbers }: Awaited<ReturnType<typeof compared>>) => numbers!.filter(({ change, mayBeChance }) => change !== 'same' && !mayBeChance).map(({ what, change }) => `${what} ${change}`);

  it('names a version that is twice as slow, and nothing else about it', async () => {
    const changes = await compared(paced(once, 1), paced(once, 2, 3));
    expect(clear(changes)).toEqual(['seconds more']);
    expect(changesText(changes)).toContain('Clearly different in the new version: slower (1.02 s before, 2.04 s now)');
  });
  it('names a version that makes needless calls, though every answer is still right', async () => {
    const changes = await compared(paced(once, 1), paced(thrice, 1, 3));
    expect(clear(changes)).toEqual(['modelCalls more', 'toolCalls more', 'tokens more', 'dollars more']);
    expect(changes.counts).toMatchObject({ 'still right': 3, 'broke': 0 });
  });
  it('names nothing when a version is compared with itself', async () => {
    expect(clear(await compared(once, once))).toEqual([]);
    expect(clear(await compared(paced(once, 1), paced(once, 1, 3)))).toEqual([]);
  });
  it('changes nothing else, and nobody notices it who does not ask for it', async () => {
    const [without, on] = [await compareVersions({ cases, before: once, after: thrice }), await compared(once, thrice)];
    expect([without, without.before, without.after].flatMap(Object.keys)).not.toContain('numbers');
    const { numbers: _, before: { numbers: _old, ...before }, after: { numbers: _now, ...after }, ...rest } = on;
    expect({ ...rest, before, after }).toEqual(without);
    expect(changesText(without)).not.toMatch(/What it took|Clearly different/);
  });
});

it('the example shows needless calls and what they cost', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  await import('../examples/numbers.js');
  const printed = log.mock.calls.flat().join('\n');
  log.mockRestore();
  expect(printed).toContain('more model calls (2 before, 3 now); more tool calls (1 before, 2 now); more tokens (860 before, 1,290 now); more expensive (0.0022 dollars before, 0.0033 dollars now)');
});
