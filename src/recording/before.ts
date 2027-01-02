import { bag } from './bag.js';
import { hidesQuestion } from './hidden.js';
import { saidIn, turnsIn } from './history.js';
import { remembersMore } from './remembers.js';
import { turnOf } from './turn.js';
import type { Earlier, SavedRun } from './types.js';

/** No talk is longer. A damaged file could say any number, and must not take the others down with it. */
const longestTalk = 10_000;

/** Which conversation a run belongs to, so that its turns in other files can be found. Nothing when the file does not say it, or hides a part of it. */
function talkOf({ recording: { snapshot } }: SavedRun): string | undefined {
  const { tenant, principal, conversationId } = bag(bag(bag(snapshot)['sharedState'])['runIdentity']);
  const names = [tenant, principal, conversationId];
  // Two files without a name are not one conversation, and neither are two whose names were hidden.
  const isKnown = conversationId !== undefined && names.every((name) => name === undefined || (typeof name === 'string' && name.trim() !== '' && !hidesQuestion({ question: name })));
  return isKnown ? JSON.stringify(names) : undefined;
}

/** Did this run end? The turn of one that crashed, waits for a person or was cut off may have been given to another question. */
const hasEnded = ({ whole, failed, answer, ownWords }: SavedRun): boolean => whole && !failed && (answer !== undefined || !ownWords);

/** What was asked and answered in a turn, out of every file that says it is this turn. The same talk can be recorded many times, so what all of them agree on is known. */
function agreed([first, ...others]: readonly SavedRun[]): Earlier | undefined {
  if (first === undefined || others.some(({ question }) => question !== first.question)) return undefined;
  const isSame = first.answer !== undefined && others.every(({ answer }) => answer === first.answer);
  return { question: first.question, ...(isSame && { answer: first.answer }) };
}

/** Finds out for every run what was asked before it. Where its own file does not hold that, the other files of the same conversation are used, by the numbers of their turns. */
export function withBefore(runs: readonly SavedRun[]): readonly SavedRun[] {
  const at = new Map<string, SavedRun[]>();
  const placed = runs.map((run) => ({ run, turn: turnOf(run.recording), talk: talkOf(run) }));
  const nameOf = (talk: string, number: number): string => `${String(number)} ${talk}`;
  for (const { run, turn, talk } of placed) if (talk !== undefined && turn !== undefined && turn.is !== 'says nothing' && hasEnded(run)) at.set(nameOf(talk, turn.number), [...(at.get(nameOf(talk, turn.number)) ?? []), run]);
  return placed.map(({ run, turn, talk }) => {
    // A file that holds the whole conversation has said it already.
    if (run.before !== undefined) return run;
    // A whole flowchart has no number of its own. Only what its agents remember can tell that it was not the first question.
    if (run.flowchart !== undefined) return remembersMore(run.recording) ? { ...run, before: [undefined] } : run;
    if (turn === undefined) return run;
    const elsewhere = (number: number): readonly SavedRun[] => (talk === undefined ? [] : (at.get(nameOf(talk, number)) ?? []));
    // A first turn that was reminded of something, or two questions with one number: then a turn before it was not counted.
    const isTooLow = (turn.number === 1 && turn.wasReminded) || (turn.is === 'may be too low' && elsewhere(turn.number).some(({ question }) => question !== run.question));
    if (turn.is === 'says nothing' || isTooLow || turn.number > longestTalk) return { ...run, before: [undefined] };
    const told = turnsIn(run.recording)?.slice(0, -1).map((one) => saidIn(one, turn.mayBeShort));
    const before = told ?? Array.from({ length: turn.number - 1 }, (_, i) => agreed(elsewhere(i + 1)));
    // Different questions can look the same once a part of them is hidden.
    return { ...run, before: before.map((one) => (one === undefined || hidesQuestion(one) ? undefined : one)) };
  });
}
