/** The few facts this library needs from one saved run. */
export interface SavedRun {
  readonly id: string;
  /** What the person asked, as the run itself recorded it. */
  readonly question: string;
  /** The agent's final answer. Absent when the run ended without one. */
  readonly answer?: string;
  /** False when the file says it stops early, or when events were dropped from it. */
  readonly whole: boolean;
  /** The run ended in an error. */
  readonly failed: boolean;
  /** Tools that ran and did not report an error, each name once. */
  readonly toolsUsed: readonly string[];
  /** The recording itself, for the checks that need all of it. Never written into an evaluation's own record. */
  readonly recording: Recording;
}

export interface Recording {
  readonly snapshot?: unknown;
  readonly events: readonly RecordedEvent[];
}

export interface RecordedEvent {
  readonly type: string;
  readonly payload?: unknown;
  readonly meta?: { readonly subflowPath?: readonly string[] };
}

/** A file this library will not judge, and why. Never dropped in silence. */
export interface Refused {
  /** Its place in the list that was handed in. */
  readonly at: number;
  readonly why: RefusedWhy;
}

export type RefusedWhy =
  | 'not a saved recording'
  | 'a recording format this version does not know'
  | 'no question is recorded'
  | 'the same run was given twice'
  | 'more than one agent or turn answered';
