import { withBefore } from './before.js';
import { readRecording } from './read.js';
import type { Refused, SavedRun } from './types.js';

/** Everything this library reads of a run, as a file would hold it. The order of the names in it means nothing, so they are put in one. */
const written = (run: SavedRun): string =>
  JSON.stringify(run, (_, value: unknown) => (typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value));

/** Reads every file it can and names every file it cannot. For every run it finds out what was asked before in the same conversation. */
export function readAll(files: readonly unknown[]): { readonly runs: readonly SavedRun[]; readonly refused: readonly Refused[] } {
  if (!Array.isArray(files)) throw new TypeError('runs must be a list of parsed recording files');
  const runs: SavedRun[] = [];
  const refused: Refused[] = [];
  for (const [at, file] of files.entries()) {
    const read = readRecording(file);
    if (typeof read === 'string') {
      refused.push({ at, why: read });
      continue;
    }
    // Counted twice, one run would look like two, and as its own twin it would hide all noise.
    const twin = runs.find(({ id }) => id === read.id);
    if (twin === undefined) runs.push(read);
    else refused.push({ at, why: written(twin) === written(read) ? 'the same run was given twice' : 'another run has the same id' });
  }
  return { runs: withBefore(runs), refused };
}
