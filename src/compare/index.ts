/**
 * Two versions of an agent on the same questions: what broke, what was fixed, and where it started. Both are judged with the flowchart of `judge`.
 *
 * Honesty and the strategies you bring are compared column by column. They never change what broke, and the more of them there are, the more uneven a change must be before it counts as more than luck.
 *
 * Shares are compared, not the worst run, so more runs on one side do not make it look worse. A case that broke is compared with the old runs that were right, so a fault that showed now and then before does not pass for noise.
 */
export { compareChart, type CaseChange, type Changes } from './chart.js';
export type { Change } from './changeRules.js';
export type { ColumnChange, ColumnTally } from './columns.js';
export type { Tally } from './tally.js';
