import { Agent, LLMCall, Sequence, askHuman, defineTool } from 'agentfootprint';
import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { saved } from '../../examples/saved.js';
import { ownSteps } from '../../test/support/wholeFlowcharts.js';
import { readAll, readRecording } from './index.js';

const provider = (...replies: object[]) => mock({ thinkingMs: 0, chunkDelayMs: 0, replies: replies as never });
const says = (content: string) => Agent.create({ provider: provider({ content }), model: 's' }).build();
const withTool = (execute: () => unknown, reactMode?: 'dynamic-grouped') =>
  Agent.create({ provider: provider({ toolCalls: [{ id: 'c', name: 'look', args: {} }] }, { content: 'Done.' }), model: 's', ...(reactMode && { reactMode }) })
    .tool(defineTool({ name: 'look', description: 'd', inputSchema: { type: 'object', properties: {} }, execute }))
    .build();

describe('a saved run, as AgentFootprint writes it', () => {
  it('gives the question, the answer and the tools that worked', async () => {
    expect(readRecording(await saved(withTool(() => 'fine'), 'What is there?'))).toMatchObject({ question: 'What is there?', answer: 'Done.', whole: true, failed: false, toolsUsed: ['look'] });
  });

  it('reads the grouped mode the same way', async () => {
    expect(readRecording(await saved(withTool(() => 'fine', 'dynamic-grouped'), 'q'))).toMatchObject({ answer: 'Done.', toolsUsed: ['look'] });
  });

  it('does not count a tool that failed', async () => {
    const run = readRecording(await saved(withTool(() => { throw new Error('offline'); }), 'q'));
    expect(run).toMatchObject({ toolsUsed: [], failed: false });
  });

  it('knows a run that ended in an error', async () => {
    const dies = Agent.create({ provider: { name: 'x', complete: () => Promise.reject(new Error('offline')) }, model: 's' }).build();
    const run = readRecording(await saved(dies, 'q'));
    expect(run).toMatchObject({ failed: true });
    expect(run).not.toHaveProperty('answer');
  });

  it('knows a run that waits for a person: no answer, and no error', async () => {
    const agent = withTool(() => askHuman('May I?'));
    const recorder = recordRun(agent as never);
    await agent.run({ message: 'q' });
    const file = JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true, runId: 'r' } }))) as unknown;
    recorder.stop();
    const run = readRecording(file);
    expect(run).toMatchObject({ failed: false });
    expect(run).not.toHaveProperty('answer');
  });

  it('is not whole when the file says so, or when events were dropped, or when nobody said', async () => {
    const file = (await saved(says('Hi.'), 'q')) as { run: object };
    expect(readRecording(await saved(says('Hi.'), 'q', false))).toMatchObject({ whole: false });
    expect(readRecording({ ...file, run: { ...file.run, droppedEvents: 2 } })).toMatchObject({ whole: false });
    expect(readRecording({ ...file, run: { runId: 'r' } })).toMatchObject({ whole: false });
  });
});

describe('what it will not judge', () => {
  const whole = 'a whole flowchart ran and not one agent, and this file does not say what it answered in the end. AgentFootprint saves that since 22.6.0';
  /** As AgentFootprint saved it before 22.6.0. */
  const older = async (chart: Parameters<typeof saved>[0]) => {
    const file = (await saved(chart, 'q')) as { recording: { events: { type: string }[] } };
    return { ...file, recording: { ...file.recording, events: file.recording.events.filter(({ type }) => type !== 'agentfootprint.runner.outcome') } };
  };
  it('a whole flowchart in an older file, and it says what is missing', async () => {
    const two = Sequence.create({ name: 'S' }).step('one', says('one') as never).step('two', says('two') as never).build();
    expect(readRecording(await older(two))).toBe(whole);
    const one = Sequence.create({ name: 'S' }).step('one', says('one') as never).build();
    expect(readRecording(await older(one))).toBe(whole);
  });

  it('but a long run that lost its first events is one without a question, because nobody knows what started it', async () => {
    const file = (await saved(says('Hi.'), 'q')) as { run: object; recording: { events: { type: string }[] } };
    const events = file.recording.events.filter(({ type }) => !/run_configured|turn_start/.test(type));
    expect(readRecording({ ...file, run: { ...file.run, droppedEvents: 2 }, recording: { ...file.recording, events } })).toBe('no question is recorded');
    expect(readRecording({ ...file, recording: { ...file.recording, events } })).toBe(whole);
    // Without a call of a model, it was no flowchart that answered either.
    expect(readRecording({ ...file, recording: { ...file.recording, events: events.filter(({ type }) => !type.endsWith('llm_start')) } })).toBe('no question is recorded');
  });

  it('but a composition inside the one agent, for example in a tool, is not another agent', async () => {
    const file = (await saved(says('Hi.'), 'q')) as { recording: { events: object[] } };
    const enter = (subflowPath: string[]) => ({ ...file, recording: { ...file.recording, events: [{ type: 'agentfootprint.composition.enter', meta: { subflowPath } }, ...file.recording.events] } });
    expect(readRecording(enter(['tool']))).toMatchObject({ answer: 'Hi.' });
    expect(readRecording(enter([]))).toBe(whole);
  });

  it.each(['turn_start', 'turn_end'])('a recording with a second %s in it', async (which) => {
    const file = (await saved(says('Hi.'), 'q')) as { recording: { events: { type: string }[] } };
    file.recording.events.push(file.recording.events.find(({ type }) => type === `agentfootprint.agent.${which}`)!);
    expect(readRecording(file)).toBe('more than one agent or turn answered');
  });

  it('a run without an agent in an older file', async () => {
    const call = LLMCall.create({ provider: provider({ content: 'x' }), model: 's' }).system('x').build();
    expect(readRecording(await older(call))).toBe(whole);
    // Nothing in it says that it was a flowchart.
    expect(readRecording(await older(ownSteps('x')))).toBe('no question is recorded');
  });

  it('an agent whose question is missing is not taken for a flowchart', async () => {
    const file = (await saved(says('Hi.'), 'q')) as { recording: { events: { type: string }[] } };
    file.recording.events = file.recording.events.filter(({ type }) => type !== 'agentfootprint.agent.turn_start');
    expect(readRecording(file)).toBe('no question is recorded');
  });

  it('another format, and files that are no recording', async () => {
    const file = (await saved(says('Hi.'), 'q')) as { recording: object };
    expect(readRecording({ ...file, format: 'agentfootprint.recording.v2' })).toBe('a recording format this version does not know');
    for (const bad of [null, undefined, 7, 'text', [], {}, { recording: null }, { ...file, recording: { events: [null] } }, { ...file, recording: {} }, { ...file, run: null }]) {
      expect(readRecording(bad)).toBe('not a saved recording');
    }
  });

  it('names every file it refuses by its place, and still reads the others', async () => {
    const file = await saved(says('Hi.'), 'q');
    const { runs, refused } = readAll([null, file, structuredClone(file), await saved(says('Hi.'), 'q')]);
    expect(runs).toHaveLength(2);
    expect(refused).toEqual([{ at: 0, why: 'not a saved recording' }, { at: 2, why: 'the same run was given twice' }]);
  });
});
