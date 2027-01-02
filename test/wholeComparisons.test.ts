/** Two whole flowcharts compared like two agents, from the files to what a person reads. */
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { dataOf } from '../src/dashboard/data.js';
import { changesText, compareMany, compareVersions, evaluate, mayRelease, tableText, type Case } from '../src/index.js';
import { findPatterns } from '../src/patterns/index.js';
import { agentThat, callThat, either, inARow, looks, ownSteps, sideBySide, twice, type Build } from './support/wholeFlowcharts.js';

const cases: readonly Case[] = [{ id: 'open', question: 'When does it open?', expect: { says: ['at 8'] } }, { id: 'close', question: 'When does it close?', expect: { says: ['at 9'] } }];
type Chart = Parameters<typeof saved>[0];
/** Says what it found for this question, and only that. */
const answers: Readonly<Record<string, string>> = { 'When does it open?': 'At 8.', 'When does it close?': 'At 9.' };
const runsOf = async (build: (answer: string, nth: number) => Chart, times = 5): Promise<readonly unknown[]> => (await Promise.all(cases.map(({ question }) => Promise.all(Array.from({ length: times }, (_, nth) => saved(build(answers[question]!, nth), question)))))).flat();
/** By turns the left one or the right one is faster, as chance has it. */
const pair = (left: Build = {}) => (answer: string, nth: number): Chart => sideBySide(agentThat('So', { takes: nth % 2 === 0 ? 12 : 0, ...left }), agentThat(answer, { takes: nth % 2 === 0 ? 0 : 12 }));

describe('two whole flowcharts', () => {
  it('are compared like two agents: what broke, and at which step of which agent', async () => {
    const [before, after] = [await runsOf((answer) => inARow(agentThat('So.'), callThat(answer))), await runsOf((answer) => inARow(agentThat('So.'), callThat(answer.replace('8', '7'))))];
    const changes = await compareVersions({ cases, before, after });
    expect(changes.cases.map(({ id, change, mayBeChance }) => [id, change, mayBeChance])).toEqual([['open', 'broke', false], ['close', 'still right', undefined]]);
    expect(changes.cases[0]!.difference).toMatchObject({ found: 'yes', event: 'stream.llm_end in step-2', field: 'content', before: '"At 8."', after: '"At 7."' });
    expect(changes).toMatchObject({ before: { refused: [], unmatched: [] }, after: { refused: [], unmatched: [] } });
    expect((await mayRelease(changes)).why).toEqual(['1 question broke: open']);
    expect(changesText(changes)).toContain('stream.llm_end in step-2');
  });
  it('can have the same answer from quite another flowchart', async () => {
    const changes = await compareVersions({ cases, before: await runsOf((answer) => inARow(agentThat('So.'), callThat(answer))), after: await runsOf((answer) => agentThat(answer)) });
    expect(changes.cases.map(({ change }) => change)).toEqual(['still right', 'still right']);
    expect(changes.sameSetUp).toBeUndefined();
  });
  it('say that they are the same when they are, whichever of two agents side by side was faster', async () => {
    const changes = await compareVersions({ cases, before: await runsOf(pair()), after: await runsOf((answer, nth) => pair()(answer, nth + 1)) });
    expect(changes.cases.map(({ change, difference }) => [change, difference])).toEqual([['still right', { found: 'no', varying: [] }], ['still right', { found: 'no', varying: [] }]]);
    expect(changes.sameSetUp).toEqual({ notCompared: [] });
  });
  it('show a change in one of two agents side by side as that change, and not as another order', async () => {
    const changes = await compareVersions({ cases, before: await runsOf(pair()), after: await runsOf(pair({ system: 'Be long.' })) });
    for (const { difference } of changes.cases) expect(difference).toMatchObject({ found: 'yes', event: 'context.injected (system-prompt) in left', before: '"Be short."', after: '"Be long."' });
  });
  it('stay comparable when one goes round twice', async () => {
    const round = (first: string) => (answer: string) => twice(agentThat('', { replies: [looks, { content: first }, looks, { content: answer }] }));
    const changes = await compareVersions({ cases, before: await runsOf(round('So.')), after: await runsOf(round('Or so.')) });
    expect(changes.cases[0]!.difference).toMatchObject({ event: 'agent.turn_end in body', field: 'finalContent', before: '"So."', after: '"Or so."' });
  });
  it('without an agent are compared by your own version', async () => {
    const changes = await compareVersions({ cases, before: await runsOf((answer) => ownSteps(answer, '1.0.0')), after: await runsOf(() => ownSteps('At 8.', '2.0.0')) });
    expect(changes.cases.map(({ id, change }) => [id, change])).toEqual([['open', 'cannot tell'], ['close', 'broke']]);
    expect(changes.sameSetUp).toBeUndefined();
  });
});

it('one file of the old flowchart among those of the new one is named, with the agent in which they differ', async () => {
  const [before, after] = [await runsOf((answer) => inARow(agentThat('So.'), callThat(answer))), await runsOf((answer) => inARow(agentThat('So.', { model: 'large' }), callThat(answer)))];
  const changes = await compareVersions({ cases, before, after: [before[0], ...after.slice(1)] });
  expect(changesText(changes)).toContain('1 of 10 files of the new version has the set-up of the old version: model in step-1 is "m" there and "large" in the others (file 1).');
  expect((await mayRelease(changes)).isOk).toBe(false);
});
it('two models times two flowcharts stand in one table', async () => {
  const alone = (model: string) => (answer: string) => inARow(callThat(model === 'large' ? answer : 'At 8.', model));
  const checked = (model: string) => (answer: string) => inARow(callThat('So.', model), callThat(answer, model));
  const table = await compareMany({ cases, versions: { 'small, alone': await runsOf(alone('small')), 'small, checked': await runsOf(checked('small')), 'large, alone': await runsOf(alone('large')), 'large, checked': await runsOf(checked('large')) } });
  expect(table.versions.map(({ name, right, mixUps, refused }) => [name, right, mixUps, refused])).toEqual([['small, alone', 0, [], []], ['small, checked', 2, [], []], ['large, alone', 2, [], []], ['large, checked', 2, [], []]]);
  expect(table.sameSetUps).toEqual([]);
  expect(tableText(table)).toContain('2 questions, 4 versions');
});
it('the ways of whole flowcharts are told with the agent that took each step', async () => {
  const runs = [...(await runsOf((answer) => either(true, agentThat(answer), callThat(answer)))), ...(await runsOf((answer) => either(false, agentThat(answer), callThat(answer)), 1))];
  const { ways } = await findPatterns(runs);
  expect(ways.map(({ way, runs: some }) => [way, some.length])).toEqual([['look in one', 10], ['no tool', 2]]);
});
it('the dashboard says which agent took each step', async () => {
  const data = dataOf({ versions: [{ name: 'Mine', evaluation: await evaluate({ cases, runs: await runsOf(pair(), 1), numbers: true }) }] });
  const text = JSON.stringify(data);
  for (const what of ['look in left', 'look in right', 'model in left', 'model in right']) expect(text).toContain(what);
});
