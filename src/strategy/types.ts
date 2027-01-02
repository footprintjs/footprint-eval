import type { Expectation } from '../expectation/index.js';
import type { Earlier, Recording } from '../recording/index.js';

/** `good`: nothing to object to. `bad`: something is. `cannot tell`: neither can be said, and it never counts as good. */
export type Verdict = 'good' | 'bad' | 'cannot tell';

/** What a strategy says about one run. Nothing else is kept. */
export interface Opinion {
  readonly verdict: Verdict;
  /** One sentence for the person who reads the report. */
  readonly why: string;
  /** A number of your own, such as how many of the right notes reached the model. It changes no verdict. Leave it out when it is not known: then the report says so, and never takes it for 0. */
  readonly number?: number;
}

/** What the number of a strategy counts. It only changes the words of the report. */
export interface NumberKind {
  /** What stands behind the number, such as `of the right notes`. */
  readonly unit?: string;
  /** Which way is better. Without it the report says `higher` and `lower`. */
  readonly better?: 'more' | 'less';
}

/** What a strategy gets to see: one whole run that ended with an answer. */
export interface Look {
  readonly caseId: string;
  readonly runId: string;
  readonly question: string;
  /** What was asked and answered before in the same conversation, in order. Absent when it was the first question, and when the recording does not say whether it was. */
  readonly before?: readonly Earlier[];
  /** The model's own words, never empty. */
  readonly answer: string;
  readonly expect: Expectation;
  /** Everything the run recorded. It is a copy, made when you first ask for it, so changing it changes nothing else. */
  readonly recording: Recording;
}

/**
 * One way to judge a run, and the name of the column it fills. Bring your own: a rule, an AI judge, a person's list.
 * It never changes whether an answer is right.
 */
export interface Strategy {
  readonly name: string;
  readonly judge: (look: Look) => Opinion | Promise<Opinion>;
  /** Say `true` when the same run always gets the same verdict, as with a fixed rule. An AI judge does not. Otherwise the report adds a remark. */
  readonly sameEveryTime?: boolean;
  /** What its number counts, when it gives one. */
  readonly number?: NumberKind;
}

/** One opinion in its column. */
export interface Cell extends Opinion {
  readonly column: string;
  /** The column's own word for the verdict, such as `right` or `no warning`. */
  readonly word: string;
  /** The strategy itself broke down. This says nothing about the run. */
  readonly failed?: true;
  /** What the column of your people knows and does not count, such as an old verdict. The report says in how many runs. A strategy that you bring has none. */
  readonly notCounted?: readonly string[];
}
