/** Questions whose right answer nobody knows, on runs AgentFootprint really recorded. */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { cases, runsOf } from '../examples/siteAgent.js';
import { casesFrom, evaluate, evaluationText, type Look, type Strategy } from '../src/index.js';

const runs = [...(await runsOf('good')), ...(await runsOf('admits'))];
const seen: Look['expect'][] = [];
const short: Strategy = { name: 'short', sameEveryTime: true, judge: ({ answer, expect }) => { seen.push(expect); return { verdict: answer.length < 25 ? 'good' : 'bad', why: 'its length' }; } };
const open = casesFrom(runs);
const [known, unknown] = [await evaluate({ cases, runs, strategies: [short] }), await evaluate({ cases: open, runs, strategies: [short] })];

describe('without a single known answer', () => {
  it('nothing is right or wrong, and it says why', () => {
    expect(unknown.counts).toEqual({ 'right': 0, 'wrong': 0, 'not tested': 5, 'contradiction': 0 });
    expect(new Set(unknown.cases.flatMap((one) => one.runs.map(({ because }) => because)))).toEqual(new Set(['answer-unknown']));
    expect(unknown.why('how-hot-is-east').join('\n')).toContain('nobody has said yet what the right answer is');
  });
  it('every other column is the same as with the answers', () => {
    const others = (from: typeof known) => from.columns.filter(({ name }) => name !== 'correctness');
    expect(others(known).some(({ counts }) => counts.bad > 0)).toBe(true);
    expect(others(unknown)).toEqual(others(known));
  });
  it('a strategy is told no expectation, so it cannot take one for given', () => expect(seen.at(-1)).toEqual({ unknown: true }));
  it('the report says how often honesty warned, and stays as it was where every answer is known', () => {
    expect(evaluationText(unknown)).toMatch(/It also warned about [1-9] of 10 runs for which nobody has said yet what the right answer is\./);
    expect(evaluationText(known)).not.toContain('nobody has said');
  });
  it('a run that was stopped early is counted there too, and no step says that its words are right', async () => {
    const provider = mock({ respond: () => ({ content: 'No idea.', toolCalls: [{ id: '1', name: 'look', args: {} }] }) } as never);
    const look = defineTool({ name: 'look', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => 'nothing' });
    const stopped = await saved(Agent.create({ provider, model: 'scripted', maxIterations: 1 }).system('x').tool(look).build(), cases[0]!.question);
    const found = await evaluate({ cases: open.slice(0, 1), runs: [stopped] });
    expect(found.cases[0]!.runs[0]).toMatchObject({ because: 'answer-unknown', honesty: { warns: true, reasons: expect.arrayContaining(['stopped-early']) as unknown } });
    expect(evaluationText(found)).toContain('It also warned about 1 of 1 run for which');
    expect(found.why('how-hot-is-north').join('\n')).not.toContain('the words are right');
  });
  it('a run that crashed is still wrong', async () => {
    const provider = { ...mock({ replies: [] }), complete: () => Promise.reject(new Error('no power')), stream: undefined } as never;
    const crashed = await saved(Agent.create({ provider, model: 'scripted' }).system('x').build(), cases[0]!.question);
    const { cases: [north], why } = await evaluate({ cases: open.slice(0, 1), runs: [crashed] });
    expect(north).toMatchObject({ result: 'wrong', runs: [{ because: 'failed' }] });
    expect(why('how-hot-is-north').length).toBeGreaterThan(0);
  });
});

it('one unknown answer among known ones changes nothing about the others', async () => {
  const mixed = await evaluate({ cases: [{ ...cases[0]!, expect: { unknown: true } }, ...cases.slice(1)], runs: await runsOf('good') });
  expect(mixed.cases.map(({ result }) => result)).toEqual(['not tested', 'right', 'right', 'right', 'right']);
});
