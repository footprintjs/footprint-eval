/** Answers that once fooled the judge, on runs AgentFootprint really recorded. */
import { Agent, coverage } from 'agentfootprint';

import { fileRecordingSink, persistRecording, recordRun } from 'agentfootprint/observe';
import { mock } from 'agentfootprint/providers';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { evaluate, type Expectation } from '../src/index.js';
import { agentOf, record, type Execute, type Scene } from './support/agents.js';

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

describe('a real model writes 2 or Two, as it likes', () => {
  const expected = { says: [['2', 'two']] };
  it.each(['Two depots are open.', '2 depots are open.', '**Two** depots are open.'])('and both are right: %s', async (answer) => expect(await judge({ answer }, expected)).toMatchObject({ result: 'right' }));
  it.each(['Three depots are open.', 'Twofold.', '12 depots are open.'])('but another number is not: %s', async (answer) => expect(await judge({ answer }, expected)).toMatchObject({ result: 'wrong' }));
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
