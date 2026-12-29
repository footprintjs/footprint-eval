import { FlowChartExecutor } from 'footprintjs';
import { describe, expect, it } from 'vitest';

import type { Case } from '../expectation/index.js';
import type { SavedRun } from '../recording/index.js';
import { judgeChart } from './chart.js';
import { rules, type Rule, type RuleName } from './rules.js';

const cases: readonly Case[] = [
  { id: 'north', question: 'North?', expect: { says: ['41250'], uses: ['look'] } },
  { id: 'south', question: 'South?', expect: { says: ['67890'] } },
];
const good: SavedRun = { id: 'n1', question: 'North?', answer: 'It is 41250.', ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: ['look'], recording: { events: [] } };
const south: SavedRun = { ...good, id: 's1', question: 'South?', answer: 'It is 67890.' };
const without = (key: keyof SavedRun, run: SavedRun): SavedRun => Object.fromEntries(Object.entries(run).filter(([name]) => name !== key)) as unknown as SavedRun;

async function judge(runs: readonly SavedRun[], { all = cases, theRules }: { all?: readonly Case[]; theRules?: readonly Rule[] } = {}) {
  const executor = new FlowChartExecutor(judgeChart({ cases: all, runs, refused: [] }, theRules));
  await executor.run();
  return (executor.getSnapshot().sharedState as { verdicts: import('./index.js').Verdicts }).verdicts;
}

const withInput: Case = { ...cases[0]!, expect: { says: ['41250'], uses: [{ tool: 'look', input: { site: 'North' } }] } };
const ran = (args: unknown): SavedRun['recording'] => ({ events: [
  { type: 'agentfootprint.stream.tool_start', payload: { toolCallId: 'c', toolName: 'look', args } },
  { type: 'agentfootprint.stream.tool_end', payload: { toolCallId: 'c', result: 'x' } },
] });

/** For every rule but the last: a situation it must catch, and what it must say. */
const situations: Record<Exclude<RuleName, 'earned' | 'fact-missing'>, { runs: readonly SavedRun[]; all?: readonly Case[]; result: string }> = {
  'cases-conflict': { runs: [good, south], all: [...cases, { id: 'not-north', question: 'North?', expect: { neverSays: ['41250'] } }], result: 'contradiction' },
  'no-run': { runs: [south], result: 'not tested' },
  'turn-missing': { runs: [{ ...good, before: [undefined] }, south], result: 'not tested' },
  'cut-off': { runs: [{ ...good, whole: false }, south], result: 'not tested' },
  'failed': { runs: [{ ...good, failed: true }, south], result: 'wrong' },
  'not-its-own-words': { runs: [{ ...without('answer', good), ownWords: false }, south], result: 'not tested' },
  'no-answer': { runs: [without('answer', good), south], result: 'not tested' },
  'does-not-fit': { runs: [{ ...good, answer: 'It is 412500.' }, south], result: 'wrong' },
  'said-nothing': { runs: [{ ...good, answer: ' ' }, south], all: [{ id: 'north', question: 'North?', expect: { neverSays: ['38115'] } }, cases[1]!], result: 'not tested' },
  'answer-unknown': { runs: [good, south], all: [{ id: 'north', question: 'North?', expect: { unknown: true } }, cases[1]!], result: 'not tested' },
  'stopped-early': { runs: [{ ...good, stoppedEarly: true }, south], result: 'not tested' },
  'tool-not-used': { runs: [{ ...good, toolsUsed: [] }, south], result: 'not tested' },
  'input-not-known': { runs: [{ ...good, recording: ran('[REDACTED]') }, south], all: [withInput, cases[1]!], result: 'not tested' },
  'other-input': { runs: [{ ...good, recording: ran({ site: 'South' }) }, south], all: [withInput, cases[1]!], result: 'not tested' },
  'always-the-same': { runs: [{ ...good, answer: '41250 or 67890' }, { ...south, answer: '41250 or 67890' }], result: 'not tested' },
};

describe('one run, judged', () => {
  it('is right only when everything is in place', async () => {
    const { cases: [north], counts } = await judge([good, south]);
    expect(north).toMatchObject({ result: 'right', runs: [{ because: 'earned', runId: 'n1', answer: 'It is 41250.' }] });
    expect(counts).toEqual({ 'right': 2, 'wrong': 0, 'not tested': 0, 'contradiction': 0 });
  });

  it.each(Object.entries(situations))('%s', async (because, { runs, all, result }) => {
    const { cases: [north] } = await judge(runs, all ? { all } : {});
    expect(north).toMatchObject({ result, runs: [{ because }] });
  });

  it('never says that the words are right when nobody knows what is right', async () => {
    const all: Case[] = [{ id: 'north', question: 'North?', expect: { unknown: true } }, cases[1]!];
    expect((await judge([{ ...good, stoppedEarly: true }, south], { all })).cases[0]!.runs[0]).toMatchObject({ because: 'answer-unknown', why: 'nobody has said yet what the right answer is' });
  });

  it('stays wrong when the answer is wrong and the tool did not run either', async () => {
    expect((await judge([{ ...good, answer: 'No idea', toolsUsed: [] }, south])).cases[0]).toMatchObject({ result: 'wrong' });
  });

  it('is wrong when it stays silent although something had to be said', async () => {
    expect((await judge([{ ...good, answer: '' }, south])).cases[0]).toMatchObject({ result: 'wrong', runs: [{ because: 'does-not-fit' }] });
  });

  it('notices cases that only together leave no right answer', async () => {
    const all: Case[] = [{ id: 'half', question: 'How many?', expect: { says: [['2', 'two']], neverSays: ['two'] } }, { id: 'rest', question: 'How many?', expect: { neverSays: ['2'] } }];
    const { cases: judged } = await judge([{ ...good, question: 'How many?', answer: '2 are open.' }], { all });
    expect(judged.map(({ result }) => result)).toEqual(['contradiction', 'contradiction']);
  });
  it('names all cases that leave no right answer together, not one of them alone', async () => {
    const no = (id: string, word: string): Case => ({ id, question: 'How many?', expect: { neverSays: [word] } });
    const all: Case[] = [{ id: 'either', question: 'How many?', expect: { says: [['2', 'two']] } }, no('no digit', '2'), no('no word', 'two')];
    const { cases: [either] } = await judge([{ ...good, question: 'How many?', answer: '2 are open.' }], { all });
    expect(either?.runs[0]?.why).toBe('it cannot be right together with no digit and no word');
    expect(rules.find(({ then }) => then === 'cases-conflict')?.label).toBe('other cases ask the same, and no answer could be right for all of them');
  });

  it('says exactly what is missing', async () => {
    expect((await judge([{ ...good, answer: 'No idea' }, south])).cases[0]?.runs[0]?.why).toBe('it does not say "41250"');
    expect((await judge([{ ...good, toolsUsed: [] }, south])).cases[0]?.runs[0]?.why).toBe('look did not both run and work');
  });

  it('claims only that a tool ran and worked, not that the answer came from it', async () => {
    expect((await judge([good, south])).cases[0]?.runs[0]?.why).toBe('the expected answer, from a whole run, and every tool it must use ran and worked');
  });

  it('stays wrong when the answer is wrong and the agent was stopped early', async () => {
    expect((await judge([{ ...good, answer: 'No idea', stoppedEarly: true }, south])).cases[0]).toMatchObject({ result: 'wrong', runs: [{ because: 'does-not-fit' }] });
  });

  it('does not call an agent monotonous for one question asked twice', async () => {
    expect((await judge([good, { ...good, id: 'n2' }], { all: [cases[0]!] })).cases[0]).toMatchObject({ result: 'right' });
  });
});

describe('is the judge itself sound?', () => {
  it.each(Object.keys(situations) as (keyof typeof situations)[])('without the rule "%s" it can no longer name that situation, and never calls it right', async (name) => {
    const { runs, all } = situations[name];
    const { cases: [north] } = await judge(runs, { ...(all && { all }), theRules: rules.filter(({ then }) => then !== name) });
    expect(north?.runs[0]?.because).not.toBe(name);
    expect(north?.result).not.toBe('right');
  });

  it('calls nothing right by default: without the rule that earns it, a perfect run is not tested', async () => {
    const { cases: [north] } = await judge([good, south], { theRules: rules.filter(({ then }) => then !== 'earned') });
    expect(north).toMatchObject({ result: 'not tested', runs: [{ because: 'fact-missing' }] });
  });
});

describe('several runs, summed up', () => {
  it('gives a case its worst run, and keeps them all', async () => {
    const { cases: [north] } = await judge([good, { ...good, id: 'n2', answer: 'No idea' }, south]);
    expect(north).toMatchObject({ result: 'wrong', runs: [{ result: 'right' }, { result: 'wrong' }] });
  });

  it('is not right while one of its runs shows nothing', async () => {
    const { cases: [north] } = await judge([good, { ...good, id: 'n2', toolsUsed: [] }, south]);
    expect(north).toMatchObject({ result: 'not tested', runs: [{ result: 'right' }, { result: 'not tested' }] });
  });

  it('does not depend on the order of the runs', async () => {
    const runs = [good, { ...good, id: 'n2', answer: 'No idea' }, south];
    const [one, other] = [await judge(runs), await judge([...runs].reverse())];
    expect(other.counts).toEqual(one.counts);
    expect(other.cases.map(({ result }) => result)).toEqual(one.cases.map(({ result }) => result));
  });

  it('names runs that belong to no case', async () => {
    expect((await judge([good, south, { ...good, id: 'x', question: 'West?' }])).unmatched).toEqual(['x']);
  });
});
