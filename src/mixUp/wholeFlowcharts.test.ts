/** Which changes to an agent inside a whole flowchart a saved run gives away. Real runs with a scripted model. */
import { Parallel } from 'agentfootprint';
import { flowchartAsMemory } from 'agentfootprint/memory';
import { flowChart } from 'footprintjs';
import { describe, expect, it } from 'vitest';

import { saved } from '../../examples/saved.js';
import { agentThat, callThat, either, inARow, looks, ownSteps, sideBySide, type Build } from '../../test/support/wholeFlowcharts.js';
import { readAll } from '../recording/index.js';
import { mixUpsBetween } from './index.js';
import { otherSetUp } from './another.js';
import { setUpOf } from './setUp.js';

type Chart = Parameters<typeof saved>[0];
const none = { before: [], after: [] };
const filesOf = async (build: () => Chart, many = 2, question = 'q?') => readAll(await Promise.all(Array.from({ length: many }, () => saved(build(), question))));
const row = (build: Build = {}) => () => inARow(agentThat('At 7.', build), callThat('At 8.'));
/** One file of another build among three that are as they should be. */
const oneOf = async (usual: () => Chart, other: () => Chart) => mixUpsBetween(await filesOf(usual), { runs: [...(await filesOf(usual, 3)).runs, ...(await filesOf(other, 1)).runs], refused: [] }, none).after;

it.each<[string, Build, string, string, string]>([
  ['model', { model: 'other' }, 'model in step-1', '"other"', '"m"'],
  ['system text', { system: 'Be long.' }, 'systemText in step-1', '"Be long."', '"Be short."'],
  ['description of a tool', { tool: 'Looks twice' }, 'tools.look in step-1', '"Looks twice"', '"Looks"'],
  ['temperature', { temperature: 0.5 }, 'temperature in step-1', '0.5', 'nothing'],
  ['step limit', { maxIterations: 3 }, 'maxIterations in step-1', '3', '10'],
])('notices another %s of an agent inside, and says which agent', async (_, build, field, here, others) => {
  expect(await oneOf(row(), row(build))).toEqual([expect.objectContaining({ at: [3], of: 4, field, here, others })]);
  expect(mixUpsBetween(await filesOf(row()), await filesOf(row(build)), none).sameSetUp).toBeUndefined();
});
it('notices one agent more, and your own version of your own steps', async () => {
  expect(await oneOf(row(), () => inARow(agentThat('At 7.'), callThat('At 8.'), callThat('At 8.')))).toEqual([expect.objectContaining({ at: [3], field: 'model in step-3', also: expect.arrayContaining(['steps', 'fingerprint of the flowchart']) as string[] })]);
  expect(await oneOf(() => ownSteps('At 8.', '1.0.0'), () => ownSteps('At 9.', '2.0.0'))).toEqual([expect.objectContaining({ at: [3], field: 'flowchart.version', here: '"2.0.0"', others: '"1.0.0"' })]);
});
it('notices another id of a memory inside and of the whole flowchart, which is all there is to tell two rules apart', async () => {
  const note = flowChart<{ formatted: object[] }>('Pick', (scope) => { scope.formatted = [{ role: 'system', content: 'a note' }]; }, 'pick').build();
  const remembers = (id: string, name: string) => row({ adds: (agent) => agent.memory(flowchartAsMemory({ id, name, read: note } as never)) });
  expect(await oneOf(remembers('notes', 'newest'), remembers('notes', 'same words'))).toEqual([]);
  expect(await oneOf(remembers('notes', 'newest'), remembers('words', 'same words'))).toEqual([expect.objectContaining({ at: [3], field: 'steps' })]);
  const joins = (id: string) => () => Parallel.create({ id, name: 'Both' }).branch('left', callThat('At 7.')).branch('right', callThat('At 8.')).mergeWithFn(() => 'At 8.').build() as Chart;
  expect(await oneOf(joins('one'), joins('two'))).toEqual([expect.objectContaining({ at: [3], field: 'flowchart.id', here: '"two"', others: '"one"' })]);
});
it('cannot notice what a step of your own does inside when it kept its version', async () => {
  expect(mixUpsBetween(await filesOf(() => ownSteps('At 8.')), await filesOf(() => ownSteps('At 9.')), none)).toEqual({ before: [], after: [], sameSetUp: { notCompared: [] } });
});

describe('what is no other set-up', () => {
  it('an agent that was not asked this time: the other way was taken', async () => {
    const [one, other] = [() => either(true, agentThat('At 8.'), agentThat('At 9.')), () => either(false, agentThat('At 8.'), agentThat('At 9.'))];
    expect(await oneOf(one, other)).toEqual([]);
  });
  it('another AgentFootprint, which gives its version to every flowchart without one', async () => {
    const { runs } = await filesOf(row(), 4);
    const { madeWith, flowchart, ...last } = runs[3]!;
    expect(flowchart!.version).toBe(madeWith!['agentfootprintVersion']);
    const later = { ...last, madeWith: { ...madeWith, agentfootprintVersion: '99.0.0' }, flowchart: { ...flowchart!, version: '99.0.0' } };
    const { after } = mixUpsBetween({ runs, refused: [] }, { runs: [...runs.slice(0, 3), later], refused: [] }, none);
    expect(after).toEqual([expect.objectContaining({ field: 'agentfootprintVersion', also: [] })]);
  });
  it('a fingerprint that was made in another way', async () => {
    const { runs } = await filesOf(row(), 4);
    const later = { ...runs[3]!, flowchart: { ...runs[3]!.flowchart!, digest: 'x', digestOf: 'something.v2' } };
    expect(setUpOf(later)['steps']!.has('fingerprint of the flowchart')).toBe(false);
    expect(setUpOf(runs[3]!)['steps']!.has('fingerprint of the flowchart')).toBe(true);
  });
  it('who was faster of two that work side by side', async () => {
    const both = (left: number, right: number) => () => sideBySide(agentThat('At 7.', { takes: left }), agentThat('At 8.', { takes: right }));
    const [one, other] = [await filesOf(both(30, 1), 1), await filesOf(both(1, 30), 1)];
    expect(setUpOf(one.runs[0]!)).toEqual(setUpOf(other.runs[0]!));
    expect(Object.keys(setUpOf(one.runs[0]!))).toEqual(Object.keys(setUpOf(other.runs[0]!)));
  });
  it('another day in the system text of an agent inside: it is named, and decides nothing', async () => {
    const day = (on: string) => row({ system: `Today is ${on} January.` });
    const where = 'numbers and dates in systemText in step-1';
    expect(await oneOf(day('1'), day('2'))).toEqual([expect.objectContaining({ field: where })]);
    expect(mixUpsBetween(await filesOf(day('1')), await filesOf(day('2')), none).sameSetUp).toEqual({ notCompared: [where] });
  });
});
it('stops before a run of another build is put beside the others', async () => {
  const { runs } = await filesOf(row(), 2);
  const [other] = (await filesOf(row({ system: 'Be long.' }), 1, 'another question')).runs;
  expect(otherSetUp(runs, other!)).toMatchObject({ field: 'systemText in step-1', here: '"Be long."' });
  expect(otherSetUp(runs, (await filesOf(row(), 1, 'another question')).runs[0]!)).toBeUndefined();
});
it('takes the last visit for the limit, and only the first call for the words', async () => {
  const { runs: [run] } = await filesOf(row({ maxIterations: 4, replies: [looks, looks, { content: 'At 8.' }] }), 1);
  expect(setUpOf(run!)['limit in step-1']).toEqual(new Map([['maxIterations in step-1', '4']]));
  expect([...setUpOf(run!)['first call in step-1']!.keys()]).toEqual(['systemText in step-1', 'tools.look in step-1']);
});
