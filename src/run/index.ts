/**
 * Asks every version every question, as often as you say, and saves each run as a file. It has a door of its own, `footprint-eval/run`, because it runs your agents, and they can spend money.
 *
 * It judges nothing. What comes out are recordings like all others, for `evaluate` and `compareVersions`. Every run gets a new agent and a conversation of its own, and the versions take turns.
 *
 * It says before the start how many runs there will be, and refuses more than you allowed. Runs that are in the folder already are kept only when you say so, and never mixed with others: not when a question changed, and not when a version is built otherwise now. What a tool does inside no file says, so a change there it cannot notice. A folder is for one program at a time: a second one is refused, because both would pay for the same runs.
 */
export { InvalidRunError } from './error.js';
export { runCases } from './runCases.js';
export type { AgentToAsk, RunResult, RunSettings } from './types.js';
