/** Something that was asked earlier in the same conversation, and what the agent answered. */
export interface Earlier {
  readonly question: string;
  /** Empty when the agent gave none. Absent when nobody knows it, for example because no file has it. */
  readonly answer?: string;
}

/** The few facts this library needs from one saved run. */
export interface SavedRun {
  readonly id: string;
  /** What the person asked, as the run itself recorded it. */
  readonly question: string;
  /** What was asked before in the same conversation, in order. An empty place is a turn that nobody knows. Absent when the file says nothing about it. */
  readonly before?: readonly (Earlier | undefined)[];
  /** The model's own final words, without the notes AgentFootprint adds under them. Absent when there are none, or when `ownWords` is false. */
  readonly answer?: string;
  /** False when the person got a text in which the model's own words cannot be told from the rest. */
  readonly ownWords: boolean;
  /** False when the file says it stops early, or when events were dropped from it. */
  readonly whole: boolean;
  /** The run ended in an error. */
  readonly failed: boolean;
  /** The agent was stopped, for example at its step limit, before it was done. */
  readonly stoppedEarly: boolean;
  /** Tools that ran and worked, each name once. A refused or failed one is not here. */
  readonly toolsUsed: readonly string[];
  /** Which versions of AgentFootprint and footprintjs made the file, by name. Absent when the file does not say it. */
  readonly madeWith?: Readonly<Record<string, unknown>>;
  /** The recording itself, for the checks that need all of it. Never written into an evaluation's own record. */
  readonly recording: Recording;
}

export interface Recording {
  readonly snapshot?: unknown;
  readonly events: readonly RecordedEvent[];
  /** The drawing of the flowchart that ran. */
  readonly structure?: unknown;
}

export interface RecordedEvent {
  readonly type: string;
  readonly payload?: unknown;
  /** `runtimeStageId` names the step of the run, and is the same at its start and at its end. `runOffsetMs` starts again at 0 when a run goes on after it waited for a person, and `wallClockMs` is the time of day. */
  readonly meta?: { readonly subflowPath?: readonly string[]; readonly runtimeStageId?: string; readonly runOffsetMs?: number; readonly wallClockMs?: number };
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
  | 'another run has the same id'
  | 'more than one agent or turn answered'
  | 'a whole flowchart ran and not one agent, and AgentFootprint does not save yet what it was asked and what it answered in the end';
