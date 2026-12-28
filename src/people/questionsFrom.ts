import type { Asked } from './file.js';
import { areAsked, newestOf, readReturned } from './returned.js';

/** A question that somebody proposed. It becomes a case when you agree: `{ id, question, expect: { says } }`. */
export interface Proposal extends Asked {
  /** The person's name and a number, such as `Ana 2`. */
  readonly id: string;
  readonly by: string;
}

/**
 * Reads the files that came back from `askForQuestions`. The same question from two people stands together.
 * Read them before you use them: `says` goes by exact words, and a person may have written none, or too many.
 */
export function questionsFrom(files: readonly unknown[]): readonly Proposal[] {
  const count = new Map<string, number>();
  const all = newestOf(readReturned(files, 'questions', areAsked)).flatMap(({ by: { id, name }, items }) =>
    items.map(({ question, rightAnswer, says }): Proposal => {
      count.set(id, (count.get(id) ?? 0) + 1);
      return { id: `${name.trim()} ${String(count.get(id))}`, by: name.trim(), question, rightAnswer, says: [...says] };
    }));
  const order = ({ question, id }: Proposal): string => `${question.toLowerCase()}\n${id}`;
  return all.sort((a, b) => (order(a) < order(b) ? -1 : 1));
}
