/** What a page saves, and what is read from it again. The browser uses this too, so nothing here needs Node. */
import type { Verdict } from '../strategy/index.js';

/** Stands at the top of every file that a page saves. */
export const FORMAT = 'footprint-eval.people.v1';

/** What a person can press. The last one counts as no verdict. */
export type Said = Verdict | 'not my subject';

/** All of them, in the order of the buttons. */
export const allSaid: readonly Said[] = ['good', 'bad', 'cannot tell', 'not my subject'];

/** Two names that differ only in capitals or in spaces around them are the same name. */
export const calledAs = (name: string): string => name.trim().normalize().toLowerCase();

/** One press of a button. The marks stand for the texts, so the file that comes back holds none of them. */
export interface Judged {
  readonly question: string;
  /** Stands for the question and the answer together. */
  readonly answer: string;
  readonly column: string;
  /** Stands for the words of the column, because other words ask for something else. */
  readonly words: string;
  readonly said: Said;
}

/** What a verdict belongs to: one answer, judged by some words. The mark of the answer stands for its question too, and the one of the words for the column's name. */
export const placeOf = ({ answer, words }: Pick<Judged, 'answer' | 'words'>): string => JSON.stringify([answer, words]);

/** One question that a person wrote. */
export interface Asked {
  readonly question: string;
  /** The right answer in the person's own words. */
  readonly rightAnswer: string;
  /** Words and numbers that must be in a right answer. */
  readonly says: readonly string[];
}

/** Who pressed the buttons. */
export interface Person {
  readonly id: string;
  readonly name: string;
}

/** One file that comes back. */
export interface Returned<Item> {
  readonly format: typeof FORMAT;
  readonly holds: 'verdicts' | 'questions';
  /** Which page it was. The newest file of a person replaces the older ones from the same page. */
  readonly page: string;
  /** The id stands for one name in one browser. */
  readonly by: Person;
  readonly savedAt: string;
  readonly items: readonly Item[];
}
