import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';

interface Asked {
  run(input: { message: string }): Promise<unknown>;
}

/** Runs an agent once and returns what `persistRecording` would write to a file. A run that throws is saved too. */
export async function saved(agent: Asked, message: string, complete = true): Promise<unknown> {
  // AgentFootprint 22.3.0: `Agent` misses `recordRun`'s own parameter type under `exactOptionalPropertyTypes`. Only the type is off.
  const recorder = recordRun(agent as unknown as Parameters<typeof recordRun>[0]);
  try {
    await agent.run({ message }).catch(() => undefined);
    return JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete } }))) as unknown;
  } finally {
    recorder.stop();
  }
}
