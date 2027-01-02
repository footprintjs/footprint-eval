/** Files of one version that describe an agent that was built otherwise than in most files of this version. */
export interface MixUp {
  /** Their places in the list that you handed in, counted from 0. */
  readonly at: readonly number[];
  /** The ids of their runs. */
  readonly runs: readonly string[];
  /** How many files of this version could be read. */
  readonly of: number;
  /** The first field that differs, for example `memories[0].retrieval`, `systemText` or `tools.read_site`. */
  readonly field: string;
  /** What stands there in these files. Of a long text only the part where the two begin to differ. */
  readonly here: string;
  /** What stands there in most of the others, or `different things`. */
  readonly others: string;
  /** `others` are only those that were asked the same question, because this field may fit the question. */
  readonly sameQuestion?: true;
  /** Further fields that differ. */
  readonly also: readonly string[];
  /** The cases whose result rests on one of these files. */
  readonly cases: readonly string[];
  /** Set by a comparison, when a version holds files of both kinds: who describes the other version? `these` files do, or all `the others` do, because they are more than half. */
  readonly otherVersion?: 'these' | 'the others';
}

/** Both versions describe the same set-up. */
export interface SameSetUp {
  /** Fields of which that is not known: they can change by themselves, as with the day, or are hidden, or only one version says something there. */
  readonly notCompared: readonly string[];
  /** The cases for which it is so, when for another one the two clearly differ. Absent when it is so for all. */
  readonly onlyFor?: readonly string[];
}

/** What an evaluation or one side of a comparison holds about it. Absent in one that an older version of this library made. */
export interface WithMixUps {
  readonly mixUps?: readonly MixUp[];
}

/** What is known of how an agent or a whole flowchart was built: for each part of a file its fields, and what stands there. A part that is missing is not known, as after a crash. */
export type SetUp = Readonly<Partial<Record<Part, ReadonlyMap<string, string>>>>;
/** In this order the first difference is looked for, the most telling part first. */
export const parts = ['start', 'first call', 'steps', 'limit', 'made with'] as const;
type OfOne = (typeof parts)[number];
/** Inside a whole flowchart every agent has a part of its own, because one that was not asked this time says nothing about itself. */
export type Part = OfOne | `${OfOne} in ${string}`;
/** Where in a whole flowchart something stands. Nothing is added for an agent alone. */
export const inPlace = <Name extends string>(name: Name, at: string): Name | `${Name} in ${string}` => (at === '' ? name : `${name} in ${at}`);
/** Is this that part or that field, wherever it stands? */
export const isCalled = (wanted: string, name: string): boolean => name === wanted || name.startsWith(`${wanted} in `);

/** In place of a field that is not there. Everything else is JSON, so no text of a file can be mistaken for it. */
export const nothing = 'nothing';
/** Was this hidden when the run was saved? Then two that look the same can differ. */
export const isHidden = (value: string | undefined): boolean => value?.includes('[REDACTED]') === true;
