import { readAll } from '../recording/index.js';
import { markOf } from './marks.js';

/** One answer to judge. */
export interface Card {
  readonly question: string;
  readonly answer: string;
  /** Marks for both, which go into the file that comes back. */
  readonly marks: { readonly question: string; readonly answer: string };
}

/**
 * The answers a person can judge: from whole runs that ended with one, in the model's own words. An evaluation asks its strategies about the same ones.
 * A run whose contents were hidden has none.
 * The same answer to the same question stands there once. Answers to one question stand together.
 */
export function cardsOf(files: readonly unknown[]): readonly Card[] {
  const runs = readAll(files).runs.filter((run) => run.whole && !run.failed);
  const cards = new Map<string, Card>();
  for (const { question, answer = '' } of runs) {
    const marks = { question: markOf(question), answer: markOf(question, answer) };
    if (answer.trim() !== '') cards.set(marks.answer, { question, answer, marks });
  }
  const all = [...cards.values()];
  return [...new Set(all.map(({ question }) => question))].flatMap((question) => all.filter((card) => card.question === question));
}
