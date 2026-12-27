/**
 * The questions whose answers you know, as plain data. One thing can have several wordings, of which one is enough.
 *
 * It says how an answer misses, which cases contradict each other, and which lists could not judge anything.
 */
export { InvalidCaseError, admitCases } from './admit.js';
export { misfits, unusedTools } from './check.js';
export { conflictsOf } from './conflict.js';
export type { Case, Expectation } from './types.js';
