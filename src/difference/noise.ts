import { fields, isWithin, type FieldDifference } from './fields.js';
import { isBookkeeping, type NamedStep } from './steps.js';

/** The fields in which two steps differ, without bookkeeping. */
export const differing = (one: NamedStep, other: NamedStep | undefined): readonly FieldDifference[] =>
  fields(one.payload, other?.payload).filter(({ path }) => !isBookkeeping(path));

const parentOf = (path: string): string => path.replace(/(\[\d+\]|\.?[^.[\]]+)$/, '');
const cameOrWent = ({ before, after }: FieldDifference): boolean => before === undefined || after === undefined;

/**
 * Tells whether a difference at one step is noise: the old version shows it between its own runs, at this very step.
 * Another step, another tool or another row that changes proves nothing about this one.
 * Where the old runs do not even have the same rows or keys, a row or key that comes or goes is noise too.
 */
export function noiseAt(step: NamedStep, twins: readonly (NamedStep | undefined)[]): (difference: FieldDifference) => boolean {
  const seen = twins.flatMap((twin) => differing(step, twin));
  const changing = seen.map(({ path }) => path);
  const uneven = new Set(seen.filter(cameOrWent).map(({ path }) => parentOf(path)));
  return (one) => changing.some((path) => isWithin(one.path, path)) || (cameOrWent(one) && uneven.has(parentOf(one.path)));
}
