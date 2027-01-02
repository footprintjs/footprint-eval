import type { Change, Tally } from '../change/index.js';
import type { Result } from '../judge/index.js';
import type { MixUp, SameSetUp } from '../mixUp/index.js';
import type { Refused } from '../recording/index.js';

/** One question in one version. */
export interface TableCell {
  readonly version: string;
  readonly result: Result;
  /** How many runs were right, wrong or showed nothing. */
  readonly runs: Tally;
  /** Against the version that all are compared with. That one has none. */
  readonly change?: Change;
  /** For a question that broke or was fixed: luck alone makes such a difference more than once in 20 times, shared out among all comparisons in the table. */
  readonly mayBeChance?: boolean;
}

/** One question, with a cell for every version, in the order of the versions. */
export interface TableRow {
  readonly id: string;
  readonly question: string;
  readonly cells: readonly TableCell[];
}

/** One column, and what stands in the way of trusting it. */
export interface TableVersion {
  readonly name: string;
  /** How many questions it got right in every run. One run that was wrong, or that showed nothing, is enough to lose a question, so more runs make this smaller. */
  readonly right: number;
  /** Files that could not be read, by their place in the list. */
  readonly refused: readonly Refused[];
  /** Runs that no case asks for. */
  readonly unmatched: readonly string[];
  /** Files that seem to belong to another version. */
  readonly mixUps: readonly Omit<MixUp, 'otherVersion'>[];
}

/** Two versions that describe one and the same set-up. */
export interface SameSetUps extends SameSetUp {
  readonly versions: readonly [string, string];
}

/** The whole table as plain data. */
export interface Table {
  /** The name of the version that all others are compared with. */
  readonly against: string;
  readonly versions: readonly TableVersion[];
  readonly cases: readonly TableRow[];
  /** How many comparisons share the one time in 20: every question, in every version but one. */
  readonly comparisons: number;
  /** How often every version has to be asked every question before any difference in a table of this size can be told from luck. */
  readonly runsNeeded: number;
  readonly sameSetUps: readonly SameSetUps[];
}
