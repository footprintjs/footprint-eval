/** A question while a person writes it. It runs in the browser, so nothing here needs Node. */
import type { Asked } from './file.js';

/** The three fields of the form, as they were typed. */
export interface Draft {
  readonly question: string;
  readonly rightAnswer: string;
  /** One word or number per line. */
  readonly says: string;
  /** The question on the list that this one takes the place of. Empty for a new one. */
  readonly insteadOf: string;
}

/** An empty form. */
export const noDraft: Draft = { question: '', rightAnswer: '', says: '', insteadOf: '' };
/** Has nobody typed anything yet? */
export const isBlank = ({ question, rightAnswer, says }: Draft): boolean => [question, rightAnswer, says].every((text) => text.trim() === '');
/** A question back in the form, to be changed. */
export const draftOf = ({ question, rightAnswer, says }: Asked): Draft => ({ question, rightAnswer, says: says.join('\n'), insteadOf: question });
/** What was typed into a field. A form that was emptied takes no place any more, so that the next question is a new one. */
export function typed(draft: Draft, field: 'question' | 'rightAnswer' | 'says', text: string): Draft {
  const next = { ...draft, [field]: text };
  return isBlank(next) ? { ...next, insteadOf: '' } : next;
}

/** The question that the form holds, or what is missing in it. `asked` is what is on the list already. */
export function askedIn(draft: Draft, asked: readonly Asked[]): Asked | string {
  const [question, rightAnswer] = [draft.question.trim(), draft.rightAnswer.trim()];
  if (question === '') return 'Please write the question.';
  if (rightAnswer === '') return 'Please write what the right answer is.';
  if (asked.some((one) => one.question === question && question !== draft.insteadOf)) return 'You have this question already.';
  return { question, rightAnswer, says: [...new Set(draft.says.split('\n').map((line) => line.trim()).filter((line) => line !== ''))] };
}

/** The list without this question. */
export const without = (asked: readonly Asked[], question: string): readonly Asked[] => asked.filter((one) => one.question !== question);
/** The list with this question on it, in place of the old one. */
export const putIn = (asked: readonly Asked[], one: Asked, insteadOf: string): readonly Asked[] => [...without(without(asked, insteadOf), one.question), one];
