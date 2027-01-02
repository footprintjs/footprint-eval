/** The front door. It only passes on what the folders offer. */
export { casesFrom } from './collect/index.js';
export { compareVersions, evaluate, type Bring, type Evaluation } from './facade/index.js';
export { changesText, evaluationText, type NumberedChanges } from './report/index.js';
export { InvalidCaseError, type Case, type Expectation, type WantedCall } from './expectation/index.js';
export type { Change, CaseChange, Changes, ColumnChange, ColumnTally, Tally } from './compare/index.js';
export type { Comparison, Difference } from './difference/index.js';
export type { Honesty } from './honesty/index.js';
export type { CaseResult, Column, HonestyScore, Judged, Result, RuleName, Verdicts } from './judge/index.js';
export type { MixUp, SameSetUp } from './mixUp/index.js';
export type { Measure, NumberChange, Numbers, Price, PricedStep, Prices, RunNumbers, WithNumbers } from './numbers/index.js';
export type { OwnNumber, OwnNumberChange, WithOwnNumbers } from './ownNumbers/index.js';
export type { Pattern } from './repeats/index.js';
export { mayRelease, type Asked, type Findings, type Release } from './release/index.js';
export { compareMany, tableText, type SameSetUps, type Table, type TableCell, type TableRow, type TableVersion } from './table/index.js';
export type { ModelStep, RecordedEvent, Recording, Refused, RefusedWhy, Tokens, ToolStep } from './recording/index.js';
export { InvalidStrategyError, type Cell, type Look, type NumberKind, type Opinion, type Strategy, type Verdict } from './strategy/index.js';
