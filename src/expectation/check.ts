import { mentions } from '../wording/index.js';
import type { Expectation } from './types.js';

/** What is wrong with the words of an answer. Empty means they fit. */
export function misfits(expect: Expectation, answer: string): readonly string[] {
  const missing = (expect.says ?? []).filter((phrase) => !mentions(answer, phrase));
  const forbidden = (expect.neverSays ?? []).filter((phrase) => mentions(answer, phrase));
  return [...missing.map((phrase) => `it does not say "${phrase}"`), ...forbidden.map((phrase) => `it says "${phrase}"`)];
}

/** Tools the answer should rest on that did not run, or ran and failed. */
export const unusedTools = (expect: Expectation, used: readonly string[]): readonly string[] =>
  (expect.uses ?? []).filter((tool) => !used.includes(tool));
