/**
 * One saved AgentFootprint run, read as the few facts an evaluation needs: the question, the model's own answer, the tools, and whether the recording is whole.
 *
 * AgentFootprint adds its honesty line below the answer. It is taken off again, with the model's text that the recording keeps. A tool that was refused, never started or reported a failure did not work.
 *
 * A file it cannot judge is named with its reason, never skipped in silence. This version judges runs of one agent answering one question.
 */
export { readAll } from './readAll.js';
export { hidesQuestion, isHidden } from './hidden.js';
export { stepsOf, type ModelStep, type Step, type ToolStep } from './steps.js';
export { isCount, type Tokens } from './tokens.js';
export { toolCalls, workedCalls, type ToolCall, type WorkedCall } from './tools.js';
export { FORMAT, readRecording } from './read.js';
export type { RecordedEvent, Recording, Refused, RefusedWhy, SavedRun } from './types.js';
