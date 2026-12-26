/** One question whose right answer you know. Plain data, so it can live in a JSON file. */
export interface Case {
  readonly id: string;
  /** Exactly what the person asks. Saved runs are matched to a case by this. */
  readonly question: string;
  readonly expect: Expectation;
}

export interface Expectation {
  /** Every one of these must be in the answer. */
  readonly says?: readonly string[];
  /** None of these may be in the answer. */
  readonly neverSays?: readonly string[];
  /** The answer must rest on these tools. Right words without them count as not tested. */
  readonly uses?: readonly string[];
}
