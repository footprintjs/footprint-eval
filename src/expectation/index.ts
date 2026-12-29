/**
 * The questions, and what a right answer to each of them is, as plain data. One thing can have several wordings, of which one is enough. When nobody knows the answer yet, the case says so.
 *
 * It says how an answer misses, which cases contradict each other, and which lists could not judge anything.
 */
export { InvalidCaseError, admitCases } from './admit.js';
export { asksIt, whyNotIt, type Asking } from './asks.js';
export { inputFit, type Call, type Fit } from './input.js';
export { misfits, unusedTools } from './check.js';
export { conflictsOf } from './conflict.js';
export type { Case, Expectation, WantedCall } from './types.js';
