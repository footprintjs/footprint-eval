import { fields, shape } from './fields.js';
import { isMeasure, stepsOf, type Step } from './steps.js';

/** The first real difference between two versions. */
export interface Difference {
  readonly found: 'yes';
  /** Counted from 1. */
  readonly step: number;
  readonly of: number;
  /** The kind of step, for example `stream.tool_end`. */
  readonly event: string;
  /** The field that differs. Absent when the new version takes another step here. */
  readonly field?: string;
  readonly before: string;
  readonly after: string;
}

export type Comparison =
  | Difference
  /** Nothing differs except what also differs between two runs of the old version. */
  | { readonly found: 'no' }
  /** Not looked at, or not conclusive. */
  | { readonly found: 'unknown'; readonly why: string };

const kind = (type: string): string => type.replace(/^agentfootprint\./, '');
const short = (value: unknown): string => {
  const text = JSON.stringify(value) ?? 'nothing';
  return text.length > 80 ? `${text.slice(0, 79)}…` : text;
};
const placeOf = (type: string, path: string): string => `${type} ${shape(path)}`;

/** The first step at which two runs do different things, or the end of the shorter one. */
function forkOf(one: readonly Step[], other: readonly Step[]): number {
  const at = one.findIndex((step, i) => step.type !== other[i]?.type);
  return at === -1 ? one.length : at;
}

/** Fields that change between runs of the SAME version: ids, live values, a model's wording. They prove nothing. */
function noiseOf(baseline: readonly Step[], again: readonly (readonly Step[])[]): ReadonlySet<string> {
  return new Set(
    again.flatMap((twin) => baseline.flatMap((step, i) => fields(step.payload, twin[i]?.payload).map(({ path }) => placeOf(step.type, path)))),
  );
}

/**
 * Where the new version parts ways with the old one.
 * `before` needs at least two runs of the old version. What differs between them is measured noise, never a guess.
 */
export function whereTheyPart(before: readonly (readonly Step[])[], after: readonly Step[]): Comparison {
  const [baseline, ...again] = before.map(stepsOf);
  if (baseline === undefined || again.length === 0) return { found: 'unknown', why: 'record the old version at least twice, so that noise can be told from a change' };

  const now = stepsOf(after);
  // Past this step the old version does not even agree with itself.
  const steady = Math.min(...again.map((twin) => forkOf(baseline, twin)));
  const endsAlike = again.every((twin) => twin.length === baseline.length);
  const noise = noiseOf(baseline.slice(0, steady), again);
  const fork = forkOf(baseline, now);

  for (const [i, step] of baseline.slice(0, steady).entries()) {
    const at = { found: 'yes', step: i + 1, of: baseline.length, event: kind(step.type) } as const;
    const other = now[i];
    if (i === fork || other === undefined) return { ...at, before: kind(step.type), after: other === undefined ? 'the run ends' : kind(other.type) };
    const first = fields(step.payload, other.payload).find(({ path }) => !isMeasure(path) && !noise.has(placeOf(step.type, path)));
    if (first) return { ...at, field: first.path, before: short(first.before), after: short(first.after) };
  }
  if (steady < baseline.length || !endsAlike) return { found: 'unknown', why: `the old version does not repeat itself after step ${String(steady)}` };
  if (now.length > baseline.length) return { found: 'yes', step: baseline.length + 1, of: baseline.length, event: 'end', before: 'the run ends', after: kind(now[baseline.length]!.type) };
  return { found: 'no' };
}
