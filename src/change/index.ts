/**
 * What happened to one case between two versions: it broke, it was fixed, or neither.
 *
 * Shares are compared, not the worst run, so more runs on one side do not make a version look worse. The comparison and the dashboard both go by this one table, so they never call different cases broken.
 */
export { cannotTell, changeRules, changes, sentenceFor, type Change, type ChangeFacts } from './changeRules.js';
export { factsOf, whatChanged } from './whatChanged.js';
export { shareNow, tallyOf, type Share, type Tally } from './tally.js';
