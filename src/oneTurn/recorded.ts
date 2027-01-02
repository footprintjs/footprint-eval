import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';

/** What came of it. `file` is missing when nothing of the turn could be saved, and `error` is what the agent threw, or why its turn could not be saved. */
export type Turn = { readonly file?: unknown } & ({ readonly answer: string } | { readonly whyNot: string; readonly error?: unknown });

/** One turn, saved as `persistRecording` would write it. A turn that failed is saved too. */
export async function recorded(agent: object, turn: () => Promise<unknown>): Promise<Turn> {
  // AgentFootprint 22.3.0: `Agent` misses `recordRun`'s own parameter type under `exactOptionalPropertyTypes`. Only the type is off.
  const recorder = recordRun(agent as Parameters<typeof recordRun>[0]);
  let error: unknown;
  try {
    const said = await turn().then(
      (answer) => (typeof answer === 'string' && answer.trim() !== '' ? { answer } : { whyNot: 'the agent gave no answer, or waits for something' }),
      // Not what the error says: that stands in the recording, and can hold more than a person should read.
      (thrown: unknown) => {
        error = thrown;
        return { whyNot: 'the agent failed', error };
      },
    );
    try {
      // Named after its first event. When an agent waits for a person, the event for that carries no name, and AgentFootprint would not know which run this is.
      const runId = recorder.toRecording().events[0]?.meta.runId;
      return { file: JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true, ...(runId !== undefined && { runId }) } }))) as unknown, ...said };
    } catch (why) {
      // The turns before it are worth keeping, so this is no reason to break.
      return 'error' in said ? { whyNot: 'the agent failed, and this turn could not be saved', error } : { whyNot: 'this turn could not be saved', error: why };
    }
  } finally {
    recorder.stop();
  }
}
