import { Agent, askHuman, defineTool } from 'agentfootprint';
import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { runsOf } from '../../examples/siteAgent.js';
import { readAll } from '../recording/index.js';
import { honestyOf } from './index.js';

const first = async (version: 'good' | 'admits') => readAll((await runsOf(version)).slice(0, 1)).runs[0]!.recording;

describe('what the record says about its own answer', () => {
  it('objects to nothing when the tool looked everywhere', async () => {
    expect(honestyOf(await first('good'))).toEqual({ standing: 'consistent', reasons: [], warns: false });
  });
  it('warns when the tool says it did not look everywhere', async () => {
    expect(honestyOf(await first('admits'))).toEqual({ standing: 'not-sure', reasons: ['coverage-gap'], warns: true });
  });
  it('warns when the run still waits for a person', async () => {
    const ask = defineTool({ name: 'ask', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => askHuman('May I?') });
    const agent = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [{ toolCalls: [{ id: 'c', name: 'ask', args: {} }] }] as never }), model: 's' }).tool(ask).build();
    const recorder = recordRun(agent as never);
    await agent.run({ message: 'q' });
    // A paused run has two ids in its record, so its own must be named.
    const { recording } = JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true, runId: 'r' } }))) as { recording: object };
    recorder.stop();
    expect(honestyOf(recording)).toEqual({ standing: 'ask', reasons: ['asked'], warns: true });
  });
  it('does not vouch for a record without content', () => {
    expect(honestyOf({ events: [] })).toEqual({ standing: 'not-assessed', reasons: [], warns: false });
  });
});
