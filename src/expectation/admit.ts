import { contradictsItself } from './conflict.js';
import type { Case } from './types.js';

export class InvalidCaseError extends Error {
  override readonly name = 'InvalidCaseError';
}

const isBag = (value: unknown): boolean => typeof value === 'object' && value !== null && !Array.isArray(value);
const isPhrase = (one: unknown): boolean => typeof one === 'string' && one.trim() !== '';
/** Copied first, because `every` passes over the holes in a list. */
const isListOf = (good: (one: unknown) => boolean, value: unknown): value is readonly unknown[] => Array.isArray(value) && [...value].every(good);
const isWanted = (one: unknown): boolean => isPhrase(one) || (isListOf(isPhrase, one) && one.length > 0);

/** A misspelled word such as `neverSay` would be a check that silently never runs. */
function refuseUnknown(what: string, given: object, known: readonly string[]): void {
  const unknown = Object.keys(given).filter((key) => !known.includes(key));
  if (unknown.length > 0) throw new InvalidCaseError(`${what} has "${unknown.join('", "')}", which means nothing here. It can have: ${known.join(', ')}`);
}

/** Refuses a list of cases that could not judge anything: a case that expects nothing would call every answer right. */
export function admitCases(cases: readonly Case[]): void {
  if (!Array.isArray(cases) || cases.length === 0) throw new InvalidCaseError('there are no cases');
  const seen = new Set<string>();
  for (const [at, one] of cases.entries()) {
    if (!isBag(one)) throw new InvalidCaseError(`case ${String(at + 1)} is not a case`);
    admit(one);
    if (seen.has(one.id)) throw new InvalidCaseError(`two cases are called "${one.id}"`);
    seen.add(one.id);
  }
}

function admit(one: Case): void {
  const { id, question, expect } = one;
  if (typeof id !== 'string' || id === '') throw new InvalidCaseError('every case needs an id');
  refuseUnknown(`case "${id}"`, one, ['id', 'question', 'expect']);
  if (typeof question !== 'string' || question.trim() === '') throw new InvalidCaseError(`case "${id}" asks no question`);
  if (!isBag(expect)) throw new InvalidCaseError(`case "${id}" expects nothing of the answer, so every answer would be right`);
  refuseUnknown(`what case "${id}" expects`, expect, ['says', 'neverSays', 'uses']);
  const { says, neverSays, uses } = expect;
  if (says !== undefined && !isListOf(isWanted, says)) throw new InvalidCaseError(`case "${id}": says is a list of words, or of lists such as ["2", "two"], where one is enough`);
  if (![neverSays, uses].every((list) => list === undefined || isListOf(isPhrase, list))) throw new InvalidCaseError(`case "${id}": neverSays and uses are lists of words`);
  if (!says?.length && !neverSays?.length) throw new InvalidCaseError(`case "${id}" expects nothing of the answer, so every answer would be right`);
  if (contradictsItself(one)) throw new InvalidCaseError(`case "${id}" says and never says the same thing, so no answer could be right`);
}
