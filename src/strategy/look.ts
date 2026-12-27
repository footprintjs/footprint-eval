import type { Case } from '../expectation/index.js';
import type { SavedRun } from '../recording/index.js';
import type { Look } from './types.js';

/** What one strategy sees of one run. It gets copies, so it can spoil neither the files nor what the next strategy sees. */
export function lookAt({ id: caseId, question, expect }: Case, { id: runId, answer = '', recording }: SavedRun): Look {
  let copy: Look['recording'] | undefined;
  return {
    caseId, runId, question, answer,
    expect: structuredClone(expect),
    // Recordings are large and most strategies only read the answer, so the copy is made when it is asked for.
    get recording() { return (copy ??= structuredClone(recording)); },
  };
}
