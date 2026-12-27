/** One question whose right answer you know. Plain data, so it can live in a JSON file. */
export interface Case {
  readonly id: string;
  /** Exactly what the person asks. Saved runs are matched to a case by this. */
  readonly question: string;
  readonly expect: Expectation;
}

export interface Expectation {
  /** Every one of these must be in the answer. Where a list of wordings stands, such as `['2', 'two']`, one of them is enough. */
  readonly says?: readonly (string | readonly string[])[];
  /** None of these may be in the answer. */
  readonly neverSays?: readonly string[];
  /** These tools must have run and worked. Right words without them count as not tested. It is not checked that the answer came from them. */
  readonly uses?: readonly string[];
}
