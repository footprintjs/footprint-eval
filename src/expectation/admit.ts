import { contradictsItself } from './conflict.js';
import type { Case } from './types.js';

/** A case cannot be used. The message says which one and why. */
export class InvalidCaseError extends Error {
  override readonly name = 'InvalidCaseError';
}

const isBag = (value: unknown): boolean => typeof value === 'object' && value !== null && !Array.isArray(value);
const isPhrase = (one: unknown): boolean => typeof one === 'string' && one.trim() !== '';
/** Copied first, because `every` passes over the holes in a list. */
const isListOf = (good: (one: unknown) => boolean, value: unknown): value is readonly unknown[] => Array.isArray(value) && [...value].every(good);
/** Values that a JSON file can hold. Anything else, such as a date, could never be equal to what a recording holds. */
function isJson(one: unknown): boolean {
  if (one === null || typeof one === 'string' || typeof one === 'boolean' || Number.isFinite(one)) return true;
  if (Array.isArray(one)) return [...one].every(isJson);
  return isBag(one) && [Object.prototype, null].includes(Object.getPrototypeOf(one) as null) && Object.values(one as object).every(isJson);
}
/** Something that contains itself, or goes down without an end, cannot be written down at all. */
function canBeWritten(one: unknown): boolean {
  try {
    return JSON.stringify(one) !== undefined;
  } catch {
    return false;
  }
}
const isUse = (one: unknown): boolean => {
  if (!isBag(one)) return isPhrase(one);
  const { tool, input, ...rest } = one as Readonly<Record<string, unknown>>;
  return isPhrase(tool) && isBag(input) && canBeWritten(input) && isJson(input) && Object.keys(input as object).length > 0 && Object.keys(rest).length === 0;
};
const isWanted = (one: unknown): boolean => isPhrase(one) || (isListOf(isPhrase, one) && one.length > 0);

/** A misspelled word such as `neverSay` would be a check that silently never runs. */
function refuseUnknown(what: string, given: object, known: readonly string[]): void {
  const unknown = Object.keys(given).filter((key) => !known.includes(key));
  if (unknown.length > 0) throw new InvalidCaseError(`${what} has "${unknown.join('", "')}", which means nothing here. It can have: ${known.join(', ')}`);
}

/**
 * Refuses a list of cases that could not judge anything: a case that expects nothing would call every answer right.
 * It gives back a copy. Your list may change while a slow strategy is asked, and no question must end up beside the runs of another.
 */
export function admitCases(cases: readonly Case[]): readonly Case[] {
  if (!Array.isArray(cases) || cases.length === 0) throw new InvalidCaseError('there are no cases');
  const seen = new Set<string>();
  // Array.from also visits a hole in the list, which map would skip.
  return Array.from(cases, (one, at) => {
    if (!isBag(one)) throw new InvalidCaseError(`case ${String(at + 1)} is not a case`);
    const own = admit(one);
    if (seen.has(own.id)) throw new InvalidCaseError(`two cases are called "${own.id}"`);
    seen.add(own.id);
    return own;
  });
}

function admit(one: Case): Case {
  const { id, question, after, expect } = one;
  if (typeof id !== 'string' || id === '') throw new InvalidCaseError('every case needs an id');
  refuseUnknown(`case "${id}"`, one, ['id', 'question', 'after', 'expect']);
  if (typeof question !== 'string' || question.trim() === '') throw new InvalidCaseError(`case "${id}" asks no question`);
  if (after !== undefined && !isListOf(isPhrase, after)) throw new InvalidCaseError(`case "${id}": after is a list of the questions that were asked before`);
  const asked = { id, question, ...(after && { after: [...after] }) };
  if (!isBag(expect)) throw new InvalidCaseError(`case "${id}" expects nothing of the answer, so every answer would be right`);
  refuseUnknown(`what case "${id}" expects`, expect, ['unknown', 'says', 'neverSays', 'uses']);
  const { unknown, says, neverSays, uses } = expect;
  if (unknown !== undefined) {
    if (unknown !== true || Object.keys(expect).length > 1) throw new InvalidCaseError(`case "${id}": an unknown answer is written as expect: { unknown: true }, with nothing beside it`);
    return { ...asked, expect: { unknown } };
  }
  if (says !== undefined && !isListOf(isWanted, says)) throw new InvalidCaseError(`case "${id}": says is a list of words, or of lists such as ["2", "two"], where one is enough`);
  if (neverSays !== undefined && !isListOf(isPhrase, neverSays)) throw new InvalidCaseError(`case "${id}": neverSays is a list of words`);
  if (uses !== undefined && !isListOf(isUse, uses)) throw new InvalidCaseError(`case "${id}": uses is a list of tools, each by its name or as { tool: 'read_site', input: { site: 'East' } }`);
  if (!says?.length && !neverSays?.length) throw new InvalidCaseError(`case "${id}" expects nothing of the answer, so every answer would be right`);
  if (contradictsItself(one)) throw new InvalidCaseError(`case "${id}" says and never says the same thing, so no answer could be right`);
  return {
    ...asked,
    expect: {
      ...(says && { says: says.map((wanted) => (typeof wanted === 'string' ? wanted : [...wanted])) }),
      ...(neverSays && { neverSays: [...neverSays] }),
      ...(uses && { uses: structuredClone(uses) }),
    },
  };
}
