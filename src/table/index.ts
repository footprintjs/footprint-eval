/**
 * Many versions of an agent in one table: the questions are the rows, the versions are the columns, and every cell says how many runs were right.
 *
 * All versions are compared with one of them. Every comparison in the table shares the one time in 20 that luck is allowed, so the more versions and questions there are, the clearer a difference must be.
 *
 * It counts right answers only. Where a difference started, honesty and your own strategies need two versions, and `compareVersions` shows them.
 */
export { compareMany } from './compareMany.js';
export { tableText } from './text.js';
export type { SameSetUps, Table, TableCell, TableRow, TableVersion } from './types.js';
