/**
 * Which ways do runs take, and which left the usual one? It needs saved runs and nothing else: no known answers, no AI and no key. It has a door of its own, `footprint-eval/patterns`, and is loaded only when it is asked.
 *
 * It counts and does not judge. A usual way can be wrong, and an unusual one right. It takes at least three runs with the same question before one of them can be unusual. An agent that calls many tools goes nearly every run another way, and then the count of the tools tells more.
 *
 * Only names of tools and ids of runs come out. What was asked, answered or found stays out, also of the flowchart's own record.
 */
export { findPatterns, type Patterns } from './findPatterns.js';
export { patternsText } from './text.js';
export type { ToolUse } from './toolUse.js';
export type { Questions, Unusual } from './unusual.js';
export type { Way } from './ways.js';
