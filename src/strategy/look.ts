import type { Case } from '../expectation/index.js';
import type { Earlier, SavedRun } from '../recording/index.js';
import type { Look } from './types.js';

/** What one strategy sees of one run. It gets copies, so it can spoil neither the files nor what the next strategy sees. */
export function lookAt({ id: caseId, question, expect }: Case, { id: runId, before = [], answer = '', recording }: SavedRun): Look {
  const known = before.filter((one): one is Earlier => one !== undefined);
  let copy: Look['recording'] | undefined;
  return {
    caseId, runId, question, answer,
    ...(known.length > 0 && known.length === before.length && { before: structuredClone(known) }),
    expect: structuredClone(expect),
    // Recordings are large and most strategies only read the answer, so the copy is made when it is asked for.
    get recording() { return (copy ??= structuredClone(recording)); },
  };
}
