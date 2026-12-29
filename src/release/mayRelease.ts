import { linesOf } from '../report/index.js';
import { admitAsked, type Asked, type Findings } from './findings.js';

/** Yes or no, and every reason against it. */
export interface Release {
  readonly isOk: boolean;
  /** One sentence for every rule that speaks against it. Empty when it may go out. */
  readonly why: readonly string[];
  /** How this was decided, told from the record of the check itself. */
  readonly steps: readonly string[];
}

/**
 * May this version go out? Hand in what `compareVersions` or `evaluate` gave back.
 * After a comparison, a question that broke stops it. After an evaluation, a wrong answer does. In both, so does whatever could not be judged.
 * A question that was wrong before and still is does not stop it after a comparison.
 */
export async function mayRelease(found: Findings, asked: Asked = {}): Promise<Release> {
  const all = admitAsked(found, asked);
  // Loaded only now, so that a program that never asks does not wait for it.
  const [{ releaseChart }, { runChart }] = await Promise.all([import('./chart.js'), import('../running/index.js')]);
  const { state, tell } = await runChart<{ why: readonly string[] }>(releaseChart(found, all));
  // Names come out of files, so they are written out as in the report.
  const clean = (line: string): string => linesOf([line]);
  return { isOk: state.why.length === 0, why: state.why.map(clean), steps: tell('').map(clean) };
}
