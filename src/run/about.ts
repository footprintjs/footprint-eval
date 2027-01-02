import { asksIt } from '../expectation/index.js';
import type { SavedRun } from '../recording/index.js';
import type { Wanted } from './types.js';

/** Was this run asked what is wanted, and the same before it? No also when nobody can know: an agent that hides its conversation leaves files that belong to no question, and every further run would be paid for in vain. */
export const isAbout = ({ asks }: Pick<Wanted, 'asks'>, run: Pick<SavedRun, 'question' | 'before'>): boolean =>
  asksIt({ question: asks.at(-1)!, after: asks.slice(0, -1) }, { question: run.question, before: run.before ?? [] }) === 'yes';
