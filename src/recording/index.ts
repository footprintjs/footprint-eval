/**
 * One saved AgentFootprint run, read as the few facts an evaluation needs: the question, the model's own answer, the tools, and whether the recording is whole.
 *
 * AgentFootprint adds its honesty line below the answer. It is taken off again, with the model's text that the recording keeps. A tool that was refused, never started or reported a failure did not work.
 *
 * A file it cannot judge is named with its reason, never skipped in silence. Each run is one agent answering one question. A file may also hold a whole conversation: then its last question is judged. What was asked before in the same conversation comes from the file itself, or from the other files of that conversation, by the numbers of their turns. Never by the order or the names of the files. Where those numbers cannot be trusted, what was asked before is not known.
 */
export { readAll } from './readAll.js';
export { bag, isBag, type Bag } from './bag.js';
export { hidesQuestion, isHidden } from './hidden.js';
export { stepsOf, type ModelStep, type Step, type ToolStep } from './steps.js';
export { isCount, type Tokens } from './tokens.js';
export { toolCalls, workedCalls, type ToolCall, type WorkedCall } from './tools.js';
export { earlierCalls } from './history.js';
export { FORMAT, readRecording } from './read.js';
export { recordingsIn, TALK_FORMAT, type TalkFile } from './talkFile.js';
export type { Earlier, RecordedEvent, Recording, Refused, RefusedWhy, SavedRun } from './types.js';
