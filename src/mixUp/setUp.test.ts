/** Which changes to an agent a saved run gives away. Real runs with a scripted model. */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { flowChart } from 'footprintjs';
import { expect, it } from 'vitest';

import { saved } from '../../examples/saved.js';
import { readAll } from '../recording/index.js';
import { mixUpsBetween } from './index.js';
import { setUpOf } from './setUp.js';

interface Build {
  readonly model?: string;
  readonly system?: string;
  /** A text that is always added, by who adds it. */
  readonly adds?: Readonly<Record<'steering' | 'instruction' | 'fact', string>>;
  readonly temperature?: number;
  readonly maxIterations?: number;
  readonly memory?: string;
  readonly steps?: readonly string[];
  readonly tools?: Readonly<Record<string, string>>;
  readonly code?: () => unknown;
}
const noteFrom = ([first = 'read', ...more]: readonly string[]) => {
  const give = (scope: object): void => void Object.assign(scope, { formatted: [{ role: 'system', content: 'a note' }] });
  return more.reduce((chart, step) => chart.addFunction(step, () => undefined, step), flowChart(first, give, first)).build();
};
function agentOf({ model = 'm', system = 'Be short.', memory = 'newest', steps = ['read'], tools = { look_up: 'Look it up' }, code = () => 'x', adds, ...options }: Build) {
  const build = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, reply: 'Yes.' }), model, ...options } as never).system(system);
  build.memory({ id: 'notes', type: 'semantic', timing: 'turn-start', flavor: 'rag', retrieval: memory, read: noteFrom(steps) } as never);
  for (const [name, description] of Object.entries(tools)) build.tool(defineTool({ name, description, inputSchema: { type: 'object', properties: {} }, execute: code }));
  for (const [who, systemPrompt] of Object.entries(adds ?? {})) (build as never as Record<string, (one: object) => void>)[who]!({ id: who, flavor: who === 'instruction' ? 'instructions' : who, trigger: { kind: 'always' }, inject: { systemPrompt } });
  return build.build();
}
const filesOf = async (build: Build, many = 2) => readAll(await Promise.all(Array.from({ length: many }, () => saved(agentOf(build), 'q?'))));
const none = { before: [], after: [] };

it.each<[string, Build, string, string, string]>([
  ['another model', { model: 'other' }, 'llm.model', '"other"', '"m"'],
  ['another memory', { memory: 'same-words' }, 'memories[0].retrieval', '"same-words"', '"newest"'],
  ['another step limit', { maxIterations: 3 }, 'maxIterations', '3', '10'],
  ['another temperature', { temperature: 0.5 }, 'temperature', '0.5', 'nothing'],
  ['another system text', { system: 'Be long.' }, 'systemText', '"Be long."', '"Be short."'],
  ['one tool more', { tools: { look_up: 'Look it up', send: 'Send it' } }, 'tools.send', '"Send it"', 'nothing'],
  ['another description of a tool', { tools: { look_up: 'Search for it' } }, 'tools.look_up', '"Search for it"', '"Look it up"'],
])('notices %s', async (_, build, field, here, others) => {
  const [old, now] = [await filesOf({}), await filesOf(build)];
  expect(mixUpsBetween(old, now, none).sameSetUp).toBeUndefined();
  const { after } = mixUpsBetween(old, { runs: [...(await filesOf({}, 3)).runs, now.runs[0]!], refused: [] }, none);
  expect(after).toEqual([expect.objectContaining({ at: [3], of: 4, field, here, others })]);
});
it.each(['steering', 'instruction', 'fact'] as const)('notices another text of .%s()', async (who) => {
  const adds = { steering: 'Be kind.', instruction: 'Be kind.', fact: 'Be kind.' };
  const { after } = mixUpsBetween(await filesOf({ adds }), { runs: [...(await filesOf({ adds }, 3)).runs, ...(await filesOf({ adds: { ...adds, [who]: 'Be rude.' } }, 1)).runs], refused: [] }, none);
  expect(after).toEqual([expect.objectContaining({ at: [3], field: who === 'steering' ? 'systemText' : 'instructions and facts', here: expect.stringContaining('Be rude.') as string })]);
});
it('names another day in the system text, and takes it for no other version', async () => {
  const on = (day: string, many: number) => filesOf({ system: `Today is ${day} January.` }, many);
  const [old, now] = [{ runs: [...(await on('1', 3)).runs, ...(await on('2', 2)).runs], refused: [] }, await on('2', 5)];
  const where = 'numbers and dates in systemText';
  const named = [expect.objectContaining({ at: [3, 4], field: where, here: '"2 January"', others: '"1 January"' })];
  expect(mixUpsBetween(old, now, none)).toEqual({ before: named, after: [], sameSetUp: { notCompared: [where] } });
  expect(mixUpsBetween(now, old, none)).toEqual({ before: [], after: named, sameSetUp: { notCompared: [where] } });
  expect(mixUpsBetween(old, now, none).before[0]).not.toHaveProperty('otherVersion');
});
it('names the day last, because it says the least', async () => {
  const { after } = mixUpsBetween(await filesOf({ system: 'It is 1 May.' }), { runs: [...(await filesOf({ system: 'It is 1 May.' }, 3)).runs, ...(await filesOf({ system: 'It is 2 May.', maxIterations: 3 }, 1)).runs], refused: [] }, none);
  expect(after).toEqual([expect.objectContaining({ at: [3], field: 'maxIterations', also: ['numbers and dates in systemText'] })]);
});
it('notices one step more in the flowchart of a memory that kept its name', async () => {
  const { after } = mixUpsBetween(await filesOf({}), { runs: [...(await filesOf({}, 3)).runs, ...(await filesOf({ steps: ['read', 'sort'] }, 1)).runs], refused: [] }, none);
  expect(after).toEqual([expect.objectContaining({ at: [3], field: 'steps', here: expect.stringContaining('read > sort') as string })]);
});
it('cannot notice another code of a tool, because no file holds it', async () => {
  expect(mixUpsBetween(await filesOf({}), await filesOf({ code: () => 'something else' }), none)).toEqual({ before: [], after: [], sameSetUp: { notCompared: [] } });
});
it('takes only what the agent was built with: not what a skill or a memory adds, and nothing from a later call', async () => {
  const { runs: [run] } = await filesOf({}, 1);
  const { events } = run!.recording;
  const first = events.findIndex(({ type }) => type === 'agentfootprint.stream.llm_start');
  const given = (slot: string, source: string, rawContent: string) => ({ type: 'agentfootprint.context.injected', payload: { slot, source, sourceId: 'x', rawContent } });
  const added = [given('system-prompt', 'skill', 'of a skill'), given('tools', 'skill', 'x: of a skill')];
  const later = [given('system-prompt', 'base', 'of a later call'), given('tools', 'registry', 'x: of a later call')];
  expect(setUpOf({ ...run!, recording: { ...run!.recording, events: [...events.slice(0, first), ...added, ...events.slice(first), ...later] } })).toEqual(setUpOf(run!));
});
it('takes nothing for granted after a crash before the first call of the model', async () => {
  const { runs: [whole] } = await filesOf({}, 1);
  const { runs: fine } = await filesOf({}, 3);
  const crashed = { ...whole!, recording: { ...whole!.recording, events: whole!.recording.events.slice(0, 2) } };
  expect(mixUpsBetween({ runs: fine, refused: [] }, { runs: [...fine.slice(0, 2), crashed], refused: [] }, none)).toEqual({ before: [], after: [], sameSetUp: { notCompared: [] } });
});
it('notices files that another AgentFootprint made', async () => {
  const { runs } = await filesOf({}, 4);
  const later = { ...runs[3]!, madeWith: { ...runs[3]!.madeWith, agentfootprintVersion: '99.0.0' } };
  expect(mixUpsBetween({ runs, refused: [] }, { runs: [...runs.slice(0, 3), later], refused: [] }, none).after).toEqual([expect.objectContaining({ at: [3], field: 'agentfootprintVersion', here: '"99.0.0"' })]);
});
