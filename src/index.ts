/** The front door. It only passes on what the folders offer. */
export { compareVersions, evaluate, type Evaluation } from './facade/index.js';
export { changesText, evaluationText } from './report/index.js';
export { InvalidCaseError, type Case, type Expectation } from './expectation/index.js';
export type { Change, CaseChange, Changes, Tally } from './compare/index.js';
export type { Comparison, Difference } from './difference/index.js';
export type { Honesty } from './honesty/index.js';
export type { CaseResult, HonestyScore, Judged, Result, RuleName, Verdicts } from './judge/index.js';
export type { Pattern } from './patterns/index.js';
export type { Refused, RefusedWhy } from './recording/index.js';
