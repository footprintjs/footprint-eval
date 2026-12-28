/** A question while a person writes it. It runs in the browser, so nothing here needs Node. */
import type { Asked } from './file.js';

/** The three fields of the form, as they were typed. */
export interface Draft {
  readonly question: string;
  readonly rightAnswer: string;
  /** One word or number per line. */
  readonly says: string;
}

/** An empty form. */
export const noDraft: Draft = { question: '', rightAnswer: '', says: '' };
/** Has nobody typed anything yet? */
export const isBlank = (draft: Draft): boolean => Object.values(draft).every((text: string) => text.trim() === '');
/** A question back in the form, to be changed. */
export const draftOf = ({ question, rightAnswer, says }: Asked): Draft => ({ question, rightAnswer, says: says.join('\n') });

/** The question that the form holds, or what is missing in it. */
export function askedIn(draft: Draft, others: readonly Asked[]): Asked | string {
  const [question, rightAnswer] = [draft.question.trim(), draft.rightAnswer.trim()];
  if (question === '') return 'Please write the question.';
  if (rightAnswer === '') return 'Please write what the right answer is.';
  if (others.some((one) => one.question === question)) return 'You have this question already.';
  return { question, rightAnswer, says: [...new Set(draft.says.split('\n').map((line) => line.trim()).filter((line) => line !== ''))] };
}
