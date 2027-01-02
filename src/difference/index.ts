/**
 * The first step at which a new version really differs from the old one.
 *
 * What counts as noise is measured: every field that differs between two runs of the old version at the same step. Another step, tool or row that changes proves nothing about this one. More old runs show more noise. Changing places that come before the first difference are named, because a real change can hide there. A difference after the last call of the model is marked, because it is the answer or follows from it.
 *
 * A text that holds JSON is compared field by field, unless reading it would lose something. Names out of a file are quoted unless they are plain.
 *
 * Left out by name, because two runs can agree on them by chance: streamed pieces, ids of calls and runs, and AgentFootprint's own counts of time, size and money. Some counts are still compared, for example `actual`, `overflowBy` and `projected` in the steps that report a limit, and the `bytes` of something the agent stored. A model's thoughts and their traces are left out too, because it decides anew before each call whether to think.
 */
export { keyIn, named } from './names.js';
export type { Step } from './steps.js';
export { whereTheyPart, type Comparison, type Difference } from './whereTheyPart.js';
