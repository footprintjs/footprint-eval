import type { Case } from '../expectation/index.js';
import type { Prices } from '../numbers/index.js';

/** An agent of AgentFootprint, or a whole flowchart such as `workflow()` or `graph()`. Only a case with `after` needs `followUp`, and only an agent has it. */
export interface AgentToAsk {
  run(input: { message: string; identity?: { conversationId: string } }): Promise<unknown>;
  followUp?(message: string): Promise<unknown>;
}

/** What to ask, whom, and how often. */
export interface RunSettings<Name extends string = string> {
  readonly cases: readonly Case[];
  /** For each version a function that builds a new agent or a new flowchart. It is called once for every run. */
  readonly versions: Readonly<Record<Name, () => AgentToAsk | Promise<AgentToAsk>>>;
  /** How often every version is asked every question. */
  readonly times: number;
  /** The most runs that may be made this time. More than that is refused before the first one. */
  readonly atMost: number;
  /** A folder of its own for these runs. Every run is one file in it. */
  readonly savedIn: string;
  /** Keep the runs that are in the folder already, and make only those that are missing. */
  readonly goOn?: boolean;
  /** What your models cost, by their names, as in `evaluate`. */
  readonly prices?: Prices;
  /** Dollars for all runs in the folder together. It needs `prices`. */
  readonly limit?: number;
  /** Gets every sentence as soon as it is known. Without it they are printed. */
  readonly tell?: (sentence: string) => void;
}

/** What came of it. */
export interface RunResult<Name extends string = string> {
  /** All runs of each version that were asked these questions, also those from before, for `evaluate` and `compareVersions`. */
  readonly runs: Readonly<Record<Name, readonly unknown[]>>;
  /** New runs, also those that failed. */
  readonly made: number;
  /** Of the new ones. They are saved like all others, and count as wrong. */
  readonly failed: number;
  /** Runs of these versions and these questions that were in the folder already. */
  readonly found: number;
  /** Runs that were not made, because of the limit in dollars. */
  readonly missing: number;
  /** All that was told, sentence by sentence. */
  readonly told: readonly string[];
}

/** One run that is wanted: which version is asked which question, for the how-manieth time. */
export interface Wanted {
  readonly version: string;
  readonly id: string;
  /** The question, after everything that is asked before it in the same conversation. */
  readonly asks: readonly string[];
  readonly nth: number;
}

/** A run, and its file as it was read or written. */
export interface Kept extends Wanted {
  readonly file: unknown;
}
