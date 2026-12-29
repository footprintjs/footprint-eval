import { createHash } from 'node:crypto';

import type { JudgeColumn } from '../criteria/index.js';
import type { Look } from '../strategy/index.js';

/** Stands for some texts. Another letter makes another mark. */
export const markOf = (...texts: readonly string[]): string => createHash('sha256').update(JSON.stringify(texts)).digest('hex');

/** Stands for the words of a column. A person who judged by other words judged something else. */
export const wordsOf = ({ name, asks, good, bad, cannotTell = '' }: JudgeColumn): string => markOf(name, asks, good, bad, cannotTell);

/** Marks for one question and its answer. The same words later in a conversation are another question. */
export function marksOf({ question, before, answer }: Pick<Look, 'question' | 'before' | 'answer'>): { readonly question: string; readonly answer: string } {
  if (before === undefined) return { question: markOf(question), answer: markOf(question, answer) };
  return { question: markOf(question, 'after', ...before.map((one) => one.question)), answer: markOf(question, 'after', JSON.stringify(before), answer) };
}
