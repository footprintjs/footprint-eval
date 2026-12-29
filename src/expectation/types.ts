/** One question, and what a right answer to it is. Plain data, so it can live in a JSON file. */
export interface Case {
  readonly id: string;
  /** Exactly what the person asks. Saved runs are matched to a case by this. */
  readonly question: string;
  /** What was asked before in the same conversation, in this order. An empty list means nothing. Without it, any run that asks the question counts, whatever was asked before. */
  readonly after?: readonly string[];
  readonly expect: Expectation;
}

/** A tool, and what it must have been asked for. */
export interface WantedCall {
  readonly tool: string;
  /** Only what stands here is compared, letter for letter, so the agent may send more: `{ site: 'East' }`. An empty object inside it fits only an empty one. */
  readonly input: Readonly<Record<string, unknown>>;
}

export interface Expectation {
  /** Nobody can say yet what is right, and nothing else stands beside it. No answer is right or wrong for its words then, and only the other columns say something. */
  readonly unknown?: true;
  /** Every one of these must be in the answer. Where a list of wordings stands, such as `['2', 'two']`, one of them is enough. */
  readonly says?: readonly (string | readonly string[])[];
  /** None of these may be in the answer. */
  readonly neverSays?: readonly string[];
  /** These tools must have run and worked. Right words without them count as not tested. With an `input`, they must have worked with that one. It is not checked that the answer came from them. */
  readonly uses?: readonly (string | WantedCall)[];
}
