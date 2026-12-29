import { readAll, type Earlier } from '../recording/index.js';
import { marksOf } from './marks.js';

/** One answer to judge. */
export interface Card {
  readonly question: string;
  /** What was asked and answered before in the same conversation. Absent when it was the first question. */
  readonly before?: readonly Earlier[];
  readonly answer: string;
  /** Marks for both, which go into the file that comes back. */
  readonly marks: { readonly question: string; readonly answer: string };
}

/**
 * The answers a person can judge: from whole runs that ended with one, in the model's own words. An evaluation asks its strategies about the same ones.
 * A run whose contents were hidden has none, nor has one with a turn before it that nobody knows.
 * The same answer to the same question stands there once. Answers to one question stand together.
 */
export function cardsOf(files: readonly unknown[]): readonly Card[] {
  const runs = readAll(files).runs.filter((run) => run.whole && !run.failed);
  const cards = new Map<string, Card>();
  for (const { question, before: turns = [], answer = '' } of runs) {
    const known = turns.filter((one) => one !== undefined);
    if (answer.trim() === '' || known.length < turns.length) continue;
    const one = { question, ...(known.length > 0 && { before: known }), answer };
    const marks = marksOf(one);
    cards.set(marks.answer, { ...one, marks });
  }
  const all = [...cards.values()];
  return [...new Set(all.map(({ marks }) => marks.question))].flatMap((question) => all.filter(({ marks }) => marks.question === question));
}
