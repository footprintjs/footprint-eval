import type { Case } from './types.js';

export class InvalidCaseError extends Error {
  override readonly name = 'InvalidCaseError';
}

const phrases = (list: unknown): boolean => list === undefined || (Array.isArray(list) && list.every((one) => typeof one === 'string' && one.trim() !== ''));

/** Refuses a list of cases that could not judge anything: a case that expects nothing would call every answer right. */
export function admitCases(cases: readonly Case[]): void {
  if (cases.length === 0) throw new InvalidCaseError('there are no cases');
  const seen = new Set<string>();
  for (const { id, question, expect } of cases) {
    if (typeof id !== 'string' || id === '') throw new InvalidCaseError('every case needs an id');
    if (seen.has(id)) throw new InvalidCaseError(`two cases are called "${id}"`);
    seen.add(id);
    if (typeof question !== 'string' || question.trim() === '') throw new InvalidCaseError(`case "${id}" asks no question`);
    const { says, neverSays, uses } = expect ?? {};
    if (![says, neverSays, uses].every(phrases)) throw new InvalidCaseError(`case "${id}": says, neverSays and uses are lists of words`);
    if (!says?.length && !neverSays?.length) throw new InvalidCaseError(`case "${id}" expects nothing of the answer, so every answer would be right`);
  }
}
