/**
 * An AI that judges answers. It has a door of its own, `footprint-eval/ai-judge`, so the rest of the library never calls a model. Anything that is not a finished verdict is an error. Then the column says "cannot tell", and never "good".
 *
 * Each flowchart gets only the few things it needs, and knows nothing of files, money or providers. A step that fails ends the look, and nothing is saved. The flowcharts are loaded with the first look, and the part that asks only when something has to be asked.
 */
export { backed, helpful, meaning, tone, type JudgeColumn } from '../criteria/index.js';
export { InvalidJudgeError } from './admit.js';
export { aiJudge } from './aiJudge.js';
export { inOtherWords, type OtherWords } from './otherWords.js';
export type { AiJudge, JudgeSettings, Spent } from './types.js';
export type { Price } from '../money/index.js';
