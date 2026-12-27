import { fields, upTo, type FieldDifference } from './fields.js';
import { isBeside, type NamedStep } from './steps.js';

type Test = (difference: FieldDifference) => boolean;

/** The fields in which two steps differ, without bookkeeping and thoughts. */
export const differing = (one: NamedStep, other: NamedStep | undefined): readonly FieldDifference[] =>
  fields(one.payload, other?.payload).filter(({ path }) => !isBeside(path));

const cameOrWent: Test = ({ before, after }) => before === undefined || after === undefined;

/**
 * Tells whether a difference at one step is noise: the old version shows it between its own runs, at this very step.
 * Another step, another tool or another row that changes proves nothing about this one.
 * Where the old runs do not even have the same rows or keys, a row or key that comes or goes is noise too.
 */
export function noiseAt(step: NamedStep, twins: readonly (NamedStep | undefined)[]): Test {
  const seen = twins.flatMap((twin) => differing(step, twin));
  const changing = new Set(seen.map(({ path }) => path));
  const uneven = new Set(seen.filter(cameOrWent).map(({ parent }) => parent));
  return (one) => upTo(one.path).some((path) => changing.has(path)) || (cameOrWent(one) && uneven.has(one.parent));
}

/** Tells whether the new run has a value here that no old run had. */
export function newAt(twins: readonly (NamedStep | undefined)[], now: NamedStep): Test {
  const perTwin = twins.map((twin) => {
    const paths = twin === undefined ? [''] : differing(twin, now).map(({ path }) => path);
    return { differs: new Set(paths), holdsOne: new Set(paths.flatMap(upTo)) };
  });
  return ({ path }) => perTwin.every(({ differs, holdsOne }) => holdsOne.has(path) || upTo(path).some((root) => differs.has(root)));
}
