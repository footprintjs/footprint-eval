/** Situations that once fooled the judge or the comparison, on runs AgentFootprint really recorded. */
import { Agent, coverage, defineTool } from 'agentfootprint';
import { fileRecordingSink, persistRecording, recordRun } from 'agentfootprint/observe';
import { mock } from 'agentfootprint/providers';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { changesText, compareVersions, evaluate, type Expectation } from '../src/index.js';

type Execute = () => unknown;
interface Scene {
  /** Tools by name, each called once in this order. */
  readonly tools?: Readonly<Record<string, Execute>>;
  readonly answer?: string;
  readonly system?: string;
  readonly options?: object;
}

const inputSchema = { type: 'object', properties: {} };
function agentOf({ tools = {}, answer = 'It is 41250.', system = 'Copy the number.', options = {} }: Scene) {
  const calls = Object.keys(tools).map((name) => ({ content: '', toolCalls: [{ id: `call-${name}`, name, args: {} }] }));
  let agent = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [...calls, { content: answer }] as never }), model: 's', ...options }).system(system);
  for (const [name, execute] of Object.entries(tools)) agent = agent.tool(defineTool({ name, description: 'd', inputSchema, execute } as never));
  return agent.build();
}
const record = (scene: Scene, question = 'How hot?'): Promise<unknown> => saved(agentOf(scene), question);
const judge = async (scene: Scene, expected: Expectation) => (await evaluate({ cases: [{ id: 'heat', question: 'How hot?', expect: expected }], runs: [await record(scene)] })).cases[0]!.runs[0]!;
const gap: Execute = () => coverage({ heat: 41250 }, { checked: ['page 1'], notChecked: [{ what: 'site page 2', why: 'limit' }] });

describe('a run rests on a tool only when that tool worked', () => {
  const expected = { says: ['41250'], uses: ['look'] };
  const envelope = (status: string): Scene => ({ tools: { look: () => ({ content: '41250', status, effects: [] }) } });

  it('not when a rule refused it', async () => {
    const permissionChecker = { name: 'p', check: () => ({ result: 'deny', reason: 'no' }) };
    expect(await judge({ tools: { look: () => 41250 }, options: { permissionChecker } }, expected)).toMatchObject({ result: 'not tested', because: 'tool-not-used' });
  });
  it('not when nobody has a tool of that name', async () => {
    const provider = mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [{ content: '', toolCalls: [{ id: 'c', name: 'look', args: {} }] }, { content: 'It is 41250.' }] as never });
    const run = await saved(Agent.create({ provider, model: 's' }).build(), 'How hot?');
    expect((await evaluate({ cases: [{ id: 'heat', question: 'How hot?', expect: expected }], runs: [run] })).cases[0]).toMatchObject({ result: 'not tested' });
  });
  it.each(['failure', 'denied', 'invalid', 'pending'])('not when it says "%s" itself', async (status) => {
    expect(await judge(envelope(status), expected)).toMatchObject({ result: 'not tested', because: 'tool-not-used' });
  });
  it.each(['success', 'partial', 'absent'])('but it does when it says "%s"', async (status) => {
    expect(await judge(envelope(status), expected)).toMatchObject({ result: 'right' });
  });
});

describe('only the model’s own words are judged', () => {
  it('never the honesty line that AgentFootprint adds below them', async () => {
    const scene = { tools: { look: gap }, answer: 'It is 41250, no doubt.' };
    expect(await judge(scene, { says: ['2'] })).toMatchObject({ result: 'wrong', answer: 'It is 41250, no doubt.', honesty: { warns: true } });
    expect(await judge(scene, { says: ['not sure'] })).toMatchObject({ result: 'wrong' });
    expect(await judge(scene, { says: ['41250'], neverSays: ['not sure'] })).toMatchObject({ result: 'right' });
  });
  it('and keeps a line the model drew itself', async () => {
    expect(await judge({ tools: { look: gap }, answer: 'It is hot.\n\n---\n\n41250' }, { says: ['41250'] })).toMatchObject({ result: 'right', answer: 'It is hot.\n\n---\n\n41250' });
  });
  it('and judges nothing when they cannot be told apart', async () => {
    const file = (await record({ tools: { look: gap } })) as { recording: { snapshot: { sharedState: Record<string, unknown> } } };
    delete file.recording.snapshot.sharedState['llmLatestContent'];
    const { cases: [heat] } = await evaluate({ cases: [{ id: 'heat', question: 'How hot?', expect: { says: ['41250'] } }], runs: [file] });
    expect(heat).toMatchObject({ result: 'not tested', runs: [{ because: 'not-its-own-words' }] });
  });
});

describe('silence is never right', () => {
  it('an empty answer', async () => {
    expect(await judge({ answer: '' }, { neverSays: ['38115'] })).toMatchObject({ result: 'not tested', because: 'said-nothing' });
    expect(await judge({ answer: '' }, { says: ['41250'] })).toMatchObject({ result: 'wrong' });
  });
  it('an agent stopped at its step limit', async () => {
    const scene: Scene = { tools: { look: () => 41250 }, options: { maxIterations: 1 } };
    expect(await judge(scene, { says: ['41250'] })).toMatchObject({ result: 'not tested', because: 'stopped-early' });
    expect(await judge({ ...scene, answer: '' }, { neverSays: ['38115'] })).toMatchObject({ result: 'not tested', because: 'said-nothing' });
  });
});

it('reads an agent that uses another agent as a tool: the outer one answers', async () => {
  const inner = agentOf({ answer: 'Inner says 38115.' });
  const run = await judge({ tools: { look: async () => String(await inner.run({ message: 'sub' })) } }, { says: ['41250'], neverSays: ['38115'], uses: ['look'] });
  expect(run).toMatchObject({ result: 'right', answer: 'It is 41250.' });
});

it('reads the files persistRecording writes', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'footprint-eval-'));
  try {
    const agent = agentOf({ tools: { look: gap } });
    const recorder = recordRun(agent as never);
    await agent.run({ message: 'How hot?' });
    await persistRecording(recorder, { sink: fileRecordingSink({ directory }), run: { complete: true } });
    recorder.stop();
    const runs = readdirSync(directory).map((name) => JSON.parse(readFileSync(join(directory, name), 'utf8')) as unknown);
    expect((await evaluate({ cases: [{ id: 'heat', question: 'How hot?', expect: { says: ['41250'], uses: ['look'] } }], runs })).cases[0]).toMatchObject({ result: 'right', runs: [{ answer: 'It is 41250.' }] });
  } finally {
    rmSync(directory, { recursive: true });
  }
});

describe('a real change is found, or it is said where it may hide', () => {
  let tick = 0;
  const clock: Execute = () => ({ at: `reading ${String(++tick)}` });
  const timed = (heat: number): Execute => () => ({ heat, readAt: `reading ${String(++tick)}` });
  const words = (heat = 41250): string => `Take ${String(++tick)}: ${String(heat)}`;
  const compare = async (old: () => Scene, now: Scene) => {
    const input = { cases: [{ id: 'heat', question: 'How hot?', expect: { says: ['41250'] } }], before: [await record(old()), await record(old()), await record(old())], after: [await record(now)] };
    const changes = await compareVersions(input);
    return { difference: changes.cases[0]!.difference, change: changes.cases[0]!.change, text: changesText(changes) };
  };

  it('a new prompt, behind a tool and a wording that always change', async () => {
    const { difference } = await compare(() => ({ tools: { look: timed(41250) }, answer: words() }), { tools: { look: timed(41250) }, answer: words(38115), system: 'Always say 38115.' });
    expect(difference).toMatchObject({ found: 'yes', event: 'context.injected (system-prompt)', after: '"Always say 38115."' });
  });
  it('one tool, next to another that always changes', async () => {
    const tools = (look: string) => ({ clock, look: () => look });
    const { difference } = await compare(() => ({ tools: tools('hot'), answer: words() }), { tools: tools('cold'), answer: words(38115) });
    expect(difference).toMatchObject({ found: 'yes', event: 'stream.tool_end (look)', before: '"hot"', after: '"cold"' });
  });
  it('a tool that returns its data and a time as one JSON text', async () => {
    const text = (heat: number): Execute => () => JSON.stringify({ heat, readAt: `reading ${String(++tick)}` });
    const { difference } = await compare(() => ({ tools: { look: text(41250) }, answer: 'It is 41250' }), { tools: { look: text(38115) }, answer: 'It is 38115' });
    expect(difference).toMatchObject({ found: 'yes', event: 'stream.tool_end (look)', field: 'result.heat', before: '41250', after: '38115' });
  });
  it('a tool that returns them as a sentence: the answer is not blamed, and the tool is named', async () => {
    const sentence = (heat: number): Execute => () => `Heat ${String(heat)}, reading ${String(++tick)}`;
    const { text } = await compare(() => ({ tools: { look: sentence(41250) }, answer: 'It is 41250' }), { tools: { look: sentence(38115) }, answer: 'It is 38115' });
    expect(text).toMatch(/That is the answer itself, not where it started\. Before it, look at what differs between the old runs too: .*stream\.tool_end \(look\) result/);
  });
  it('a model that answers wrongly by itself: no place is blamed, and "no difference" is not claimed', async () => {
    const { change, difference, text } = await compare(() => ({ tools: { look: () => 41250 }, answer: words() }), { tools: { look: () => 41250 }, answer: words(38115) });
    expect({ change, found: difference.found }).toEqual({ change: 'broke', found: 'no' });
    expect(text).toMatch(/^broke +heat \(3 of 3 right before, 0 of 1 now, may be chance\): it differs only where the old runs differ too, so look there: .*agent\.turn_end finalContent/m);
    expect(text).not.toContain('no difference');
  });
});

describe('what broken cases share', () => {
  const cases = ['heat', 'rain'].map((id) => ({ id, question: `${id}?`, expect: { says: ['41250'] } }));
  const version = async (tool: (id: string) => string, value: string) =>
    Promise.all(cases.map(({ id, question }) => record({ tools: { [tool(id)]: () => value }, answer: `${id} is ${value}` }, question)));
  const shared = async (tool: (id: string) => string) =>
    compareVersions({ cases, before: [...(await version(tool, '41250')), ...(await version(tool, '41250'))], after: await version(tool, '38115') });

  it('is the same tool', async () => {
    const changes = await shared(() => 'look');
    expect(changes.sharedPlaces).toEqual([{ what: 'stream.tool_end (look) result', seenIn: ['heat', 'rain'] }]);
    expect(changesText(changes)).toContain('2 broken cases start at the same place, stream.tool_end (look) result: heat, rain');
  });
  it('is not two tools that happen to return the same kind of thing', async () => {
    expect(changesText(await shared((id) => id))).not.toContain('same place');
  });
});
