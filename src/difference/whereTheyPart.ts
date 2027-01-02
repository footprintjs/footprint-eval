import { shape } from './fields.js';
import { differing, newAt, noiseAt } from './noise.js';
import { short } from './short.js';
import { isSameKind, kind, lastCallOf, stepsOf, type NamedStep, type Step } from './steps.js';

/** The first real difference between two versions. */
export interface Difference {
  readonly found: 'yes';
  /** Counted from 1. */
  readonly step: number;
  readonly of: number;
  /** The kind of step and its tool or part of the prompt, for example `stream.tool_end (read_site)`. */
  readonly event: string;
  /** The field that differs. Absent when the new version takes another step here. */
  readonly field?: string;
  readonly before: string;
  readonly after: string;
  /** Step and field without the place in a list. Two cases with the same place may share a cause. */
  readonly place: string;
  /** Earlier places that differ between the old runs too, and have a new value now. The real change can hide in one of them. */
  readonly varying: readonly string[];
  /** It comes after the last call of the model in both runs: it is the answer, or follows from it. It shows a fault, and not where the fault started. */
  readonly afterTheModel: boolean;
}

export type Comparison =
  | Difference
  /** Nothing differs except, at most, what also differs between the old runs. `varying` names those places, so a real change that hides there is not denied. */
  | { readonly found: 'no'; readonly varying: readonly string[] }
  /** Not looked at, or not conclusive. */
  | { readonly found: 'unknown'; readonly why: string };

const placeOf = (step: NamedStep, path: string): string => `${step.name} ${shape(path)}`.trim();

/** The first step at which two runs do different things, or the end of the shorter one. */
function forkOf(one: readonly Step[], other: readonly Step[]): number {
  const at = one.findIndex((step, i) => !isSameKind(step, other[i]));
  return at === -1 ? one.length : at;
}

/**
 * Where the new version parts ways with the old one.
 * `before` needs at least two runs of the old version that came out alike. What differs between them is measured noise, never a guess.
 */
export function whereTheyPart(before: readonly (readonly Step[])[], after: readonly Step[]): Comparison {
  const [baseline, ...again] = before.map(stepsOf);
  if (baseline === undefined || again.length === 0) return { found: 'unknown', why: 'record the old version at least twice, so that noise can be told from a change' };

  const now = stepsOf(after);
  // Past this step the old version does not even agree with itself.
  const steady = Math.min(...again.map((twin) => forkOf(baseline, twin)));
  const endsAlike = again.every((twin) => twin.length === baseline.length);
  const fork = forkOf(baseline, now);
  const varying = new Set<string>();
  const calls = [lastCallOf(baseline), lastCallOf(now)];
  const found = (difference: Omit<Difference, 'found' | 'of' | 'varying' | 'afterTheModel'>): Difference => ({
    found: 'yes', of: baseline.length, ...difference, varying: [...varying],
    afterTheModel: calls.every((at) => at !== -1 && difference.step - 1 > at),
  });

  for (const [i, step] of baseline.slice(0, steady).entries()) {
    const other = now[i];
    const at = { step: i + 1, event: step.name };
    if (i === fork || other === undefined) return found({ ...at, before: kind(step), after: other === undefined ? 'the run ends' : kind(other), place: `${step.name}: another step` });

    const all = differing(step, other);
    if (all.length === 0) continue;
    const twins = again.map((twin) => twin[i]);
    const isNoise = noiseAt(step, twins);
    const first = all.find((one) => !isNoise(one));
    if (first) return found({ ...at, field: first.path, before: short(first.before), after: short(first.after), place: placeOf(step, first.path) });
    for (const { path } of all.filter(newAt(twins, other))) varying.add(placeOf(step, path));
  }
  if (steady < baseline.length || !endsAlike) return { found: 'unknown', why: `the old version does not repeat itself after step ${String(steady)}` };
  const extra = now[baseline.length];
  if (extra) return found({ step: baseline.length + 1, event: 'end', before: 'the run ends', after: kind(extra), place: 'end: another step' });
  return { found: 'no', varying: [...varying] };
}
