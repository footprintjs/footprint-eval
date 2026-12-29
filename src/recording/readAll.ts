import { withBefore } from './before.js';
import { readRecording } from './read.js';
import type { Refused, SavedRun } from './types.js';

/** Reads every file it can and names every file it cannot. For every run it finds out what was asked before in the same conversation. */
export function readAll(files: readonly unknown[]): { readonly runs: readonly SavedRun[]; readonly refused: readonly Refused[] } {
  if (!Array.isArray(files)) throw new TypeError('runs must be a list of parsed recording files');
  const runs: SavedRun[] = [];
  const refused: Refused[] = [];
  for (const [at, file] of files.entries()) {
    const read = readRecording(file);
    if (typeof read === 'string') refused.push({ at, why: read });
    // Counted twice, one run would look like two, and as its own twin it would hide all noise.
    else if (runs.some(({ id }) => id === read.id)) refused.push({ at, why: 'the same run was given twice' });
    else runs.push(read);
  }
  return { runs: withBefore(runs), refused };
}
