import { mentions } from '../wording/index.js';
import type { Expectation } from './types.js';
import { wordings } from './wordings.js';

/** What is wrong with the words of an answer. Empty means they fit. */
export function misfits(expect: Expectation, answer: string): readonly string[] {
  const missing = (expect.says ?? []).map(wordings).filter((some) => !some.some((phrase) => mentions(answer, phrase)));
  const forbidden = (expect.neverSays ?? []).filter((phrase) => mentions(answer, phrase));
  return [...missing.map((some) => `it does not say ${some.map((phrase) => `"${phrase}"`).join(' or ')}`), ...forbidden.map((phrase) => `it says "${phrase}"`)];
}

/** Tools that had to be used and did not run, or ran and failed. */
export const unusedTools = (expect: Expectation, used: readonly string[]): readonly string[] =>
  [...new Set((expect.uses ?? []).map((use) => (typeof use === 'string' ? use : use.tool)))].filter((tool) => !used.includes(tool));
