/** What "cannot tell" means when a column does not say it. */
export const whenUnsure = 'The question and the answer do not show enough to decide.';

/** One thing that somebody is asked about an answer, in your own words. It becomes a column. */
export interface JudgeColumn {
  readonly name: string;
  /** The question the judge has to decide, such as "Is the answer polite?". */
  readonly asks: string;
  readonly good: string;
  readonly bad: string;
  /** When neither can be said. Without it, the judge says so whenever the question and the answer do not show enough. */
  readonly cannotTell?: string;
  /** Show an AI judge what the case expects (`says` and `neverSays`) too. Otherwise it does not know the right answer. */
  readonly seesExpected?: boolean;
  /** Show an AI judge what the tools returned during the run too, and what they were asked for. They come out of the recording and can be long. */
  readonly seesTools?: boolean;
}
