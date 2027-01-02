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
function agentOf({ model = 'm', system = 'Be short.', memory = 'newest', steps = ['read'], tools = { look_up: 'Look it up' }, code = () => 'x', ...options }: Build) {
  const build = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, reply: 'Yes.' }), model, ...options } as never).system(system);
  build.memory({ id: 'notes', type: 'semantic', timing: 'turn-start', flavor: 'rag', retrieval: memory, read: noteFrom(steps) } as never);
  for (const [name, description] of Object.entries(tools)) build.tool(defineTool({ name, description, inputSchema: { type: 'object', properties: {} }, execute: code }));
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
it('notices one step more in the flowchart of a memory that kept its name', async () => {
  const { after } = mixUpsBetween(await filesOf({}), { runs: [...(await filesOf({}, 3)).runs, ...(await filesOf({ steps: ['read', 'sort'] }, 1)).runs], refused: [] }, none);
  expect(after).toEqual([expect.objectContaining({ at: [3], field: 'steps', here: expect.stringContaining('read > sort') as string })]);
});
it('cannot notice another code of a tool, because no file holds it', async () => {
  expect(mixUpsBetween(await filesOf({}), await filesOf({ code: () => 'something else' }), none)).toEqual({ before: [], after: [], sameSetUp: { varies: [] } });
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
  expect(mixUpsBetween({ runs: fine, refused: [] }, { runs: [...fine.slice(0, 2), crashed], refused: [] }, none)).toEqual({ before: [], after: [], sameSetUp: { varies: [] } });
});
it('notices files that another AgentFootprint made', async () => {
  const { runs } = await filesOf({}, 4);
  const later = { ...runs[3]!, madeWith: { ...runs[3]!.madeWith, agentfootprintVersion: '99.0.0' } };
  expect(mixUpsBetween({ runs, refused: [] }, { runs: [...runs.slice(0, 3), later], refused: [] }, none).after).toEqual([expect.objectContaining({ at: [3], field: 'agentfootprintVersion', here: '"99.0.0"' })]);
});
