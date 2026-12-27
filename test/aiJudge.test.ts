/** The ready-made AI judge inside a whole evaluation, on runs AgentFootprint really recorded. The model is pretended. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { mock } from 'agentfootprint/providers';
import { afterAll, describe, expect, it } from 'vitest';

import { nextStep, pretendedModel } from '../examples/aiJudge.js';
import { cases, runsOf } from '../examples/siteAgent.js';
import { aiJudge, helpful, inOtherWords, meaning, tone } from '../src/aiJudge/index.js';
import { dashboardPage } from '../src/dashboard/index.js';
import { compareVersions, evaluate, evaluationText } from '../src/index.js';

const home = mkdtempSync(join(tmpdir(), 'verdicts-'));
afterAll(() => rmSync(home, { recursive: true, force: true }));
const price = { input: 2, output: 10 };
const judgeWith = (savedIn: string, provider = pretendedModel, limit = 1) => aiJudge({ provider, model: 'pretended', price, limit, savedIn: join(home, savedIn) });
const [good, hides] = [await runsOf('good'), await runsOf('hides')];

describe('an evaluation with the AI judge', () => {
  it('has its columns, and the results stay what they were', async () => {
    const judge = judgeWith('columns');
    const [plain, more] = [await evaluate({ cases, runs: hides }), await evaluate({ cases, runs: hides, strategies: [judge(helpful), judge(nextStep)] })];
    expect(more.counts).toEqual(plain.counts);
    expect(more.columns.map(({ name, counts }) => [name, ...Object.values(counts)]).slice(2)).toEqual([['helpful', 5, 0, 0], ['next step', 2, 3, 0]]);
    expect(evaluationText(more)).toMatch(/^wrong .*east .*\[next step: bad in 1 of 1, it does not say where else to look\]$/m);
    expect(evaluationText(more)).toContain('Asked again, it may say something else');
  });

  it('costs nothing the second time, also when two versions are compared', async () => {
    const strategies = (judge: ReturnType<typeof judgeWith>) => [judge(helpful), judge(nextStep)];
    const [first, second] = [judgeWith('twice'), judgeWith('twice')];
    await compareVersions({ cases, before: good, after: hides, strategies: strategies(first) });
    const { cases: changes } = await compareVersions({ cases, before: good, after: hides, strategies: strategies(second) });
    // Both versions give the same answer to three of the five questions, so 7 different answers for each column.
    expect(first.spent()).toMatchObject({ calls: 14, alreadyKnown: 6 });
    expect(second.spent()).toEqual({ dollars: 0, calls: 0, alreadyKnown: 20, notAsked: 0 });
    expect(changes.find(({ id }) => id === 'east')!.columns.find(({ column }) => column === 'next step')).toMatchObject({ change: 'worse' });
  });

  it('says "cannot tell" for what it did not ask, never "good", and the report names the limit', async () => {
    const evaluationWith = (limit: number) => evaluate({ cases, runs: good, strategies: [judgeWith(`limit ${String(limit)}`, pretendedModel, limit)(tone)] });
    const countsWith = async (limit: number) => (await evaluationWith(limit)).columns.at(-1)!.counts;
    expect(await countsWith(0.01)).toEqual({ good: 0, bad: 0, 'cannot tell': 5 });
    expect(evaluationText(await evaluationWith(0.01))).toContain('It broke down in 5 runs, first: the strategy itself failed: not asked, because this call could have passed the limit of 0.01 dollars');
    // Less than two calls set aside at once, but enough for all five one after the other.
    expect(await countsWith(0.06)).toEqual({ good: 5, bad: 0, 'cannot tell': 0 });
  });

  it('a judge that only chats spoils its own column, and the report says so', async () => {
    const chatty = mock({ thinkingMs: 0, reply: 'What a wonderful answer, good!' });
    const evaluation = await evaluate({ cases, runs: good, strategies: [judgeWith('chatty', chatty)(tone)] });
    expect(evaluation.counts.right).toBe(5);
    expect(evaluationText(evaluation)).toContain('tone: 0 runs good, 0 bad, 5 cannot tell. It broke down in 5 runs, first: the strategy itself failed: the judge did not reply with a verdict');
  });

  it('shows on the page like every other column', async () => {
    const judge = judgeWith('page');
    const evaluation = await evaluate({ cases, runs: hides, strategies: [judge(nextStep)] });
    expect(dashboardPage({ versions: [{ name: 'One', evaluation }] })).toContain('it does not say where else to look');
  });
});

describe('answers that are right in other words', () => {
  const reads = mock({ thinkingMs: 0, respond: ({ messages }) => JSON.stringify(/Moon|North/.test(messages[0]!.content) ? { why: 'no record means that it is not known', verdict: 'good' } : { why: 'another number', verdict: 'bad' }) });
  const strict = cases.map((one) => (one.id === 'moon' ? { ...one, expect: { says: ['not known'] } } : one));

  it('are found, and those that the rule calls right already are left alone', async () => {
    const evaluation = await evaluate({ cases: strict, runs: hides, strategies: [judgeWith('words', reads)(meaning)] });
    expect(evaluation.counts).toMatchObject({ right: 2, wrong: 3 });
    expect(inOtherWords(evaluation)).toEqual([{ caseId: 'moon', runId: expect.any(String), answer: 'There is no record for Moon.', missed: expect.stringContaining('"not known"'), why: 'no record means that it is not known' }]);
  });
  it('are none without the column "meaning"', async () => expect(inOtherWords(await evaluate({ cases: strict, runs: hides }))).toEqual([]));
});
