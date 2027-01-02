import { bag } from './bag.js';
import { hidesQuestion } from './hidden.js';
import type { Earlier, RefusedWhy, SavedRun } from './types.js';

/** The mark of a file that holds a whole conversation. */
export const TALK_FORMAT = 'footprint-eval.talk.v1';

/** A conversation that was held to ask its last question. */
export interface TalkFile {
  readonly format: typeof TALK_FORMAT;
  /** All questions, in the order in which they were to be asked. */
  readonly asks: readonly string[];
  /** One saved recording for every question that was asked. There are fewer of them when the agent failed, or gave no answer, before the last question. */
  readonly turns: readonly unknown[];
}

const isTalk = (file: unknown): file is TalkFile => {
  const { asks, turns } = bag(file);
  return Array.isArray(asks) && asks.every((one) => typeof one === 'string') && Array.isArray(turns) && turns.length > 0 && turns.length <= asks.length;
};

/** The saved recordings in a file: one, or one for every turn of a conversation. */
export const recordingsIn = (file: unknown): readonly unknown[] => (bag(file)['format'] === TALK_FORMAT && isTalk(file) ? file.turns : [file]);

/**
 * Reads a whole conversation as the run of its last question.
 * When the agent failed on the way there, it is that question's run that failed: whoever wanted the answer did not get one.
 */
export function readTalk(file: unknown, read: (turn: unknown) => SavedRun | RefusedWhy): SavedRun | RefusedWhy {
  if (!isTalk(file)) return 'not a saved recording';
  const { asks, turns } = file;
  const runs: SavedRun[] = [];
  for (const turn of turns) {
    // One conversation inside another is nothing that anybody held.
    const run = bag(turn)['format'] === TALK_FORMAT ? 'not a saved recording' : read(turn);
    if (typeof run === 'string') return run;
    runs.push(run);
  }
  const last = runs.at(-1)!;
  const isCut = runs.length < asks.length;
  // It goes on after every answer, so this is not how such a file is made.
  if (isCut && !last.failed && last.answer !== undefined && last.answer.trim() !== '') return 'not a saved recording';
  const before = asks.slice(0, -1).map((question, at): Earlier | undefined => {
    const run = runs[at];
    if (run === undefined) return { question };
    return hidesQuestion(run) ? undefined : { question: run.question, ...(run.answer !== undefined && { answer: run.answer }) };
  });
  return { ...last, question: isCut ? asks.at(-1)! : last.question, before };
}
