/**
 * One evaluation: every saved run against the cases, with fixed rules.
 *
 * The first rule that fits decides, and the second drawing shows all of them. Every rule needs a test in `judge.test.ts` that notices when it is gone. The honesty check needs AgentFootprint, so it is loaded only when there is a run to look at.
 *
 * Correctness and honesty are the first two columns, and every strategy you bring adds one. They only stand beside the result. No column can change it.
 */
export { EACH, judgeChart, LOOKS, type JudgeInput, type Verdicts } from './chart.js';
export type { Column, Judged } from './columns.js';
export type { LookItem } from './looks.js';
export type { Result, RuleName } from './rules.js';
export type { CaseResult, HonestyScore } from './sumUp.js';
