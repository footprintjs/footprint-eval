import { hidesQuestion } from './hidden.js';
import { bag, saidIn, turnsIn } from './history.js';
import type { Earlier, SavedRun } from './types.js';

/** No talk is longer. A damaged file could say any number, and must not take the others down with it. */
const longestTalk = 10_000;

/** Where a run stands in its conversation, by what its own file says. */
interface Place {
  /** The number of its turn, counted from 1. */
  readonly turn: number;
  /** Which conversation it belongs to, so that its turns in other files can be found. Absent when the file does not say it, or hides a part of it. */
  readonly talk?: string;
}

/** Nothing when the file does not say it. */
function placeOf({ recording: { snapshot } }: SavedRun): Place | undefined {
  const { turnNumber: turn, runIdentity } = bag(bag(snapshot)['sharedState']);
  if (typeof turn !== 'number' || !Number.isInteger(turn) || turn < 1) return undefined;
  const { tenant, principal, conversationId } = bag(runIdentity);
  const names = [tenant, principal, conversationId];
  // Two files without a name are not one conversation, and neither are two whose names were hidden.
  const isKnown = conversationId !== undefined && names.every((name) => name === undefined || (typeof name === 'string' && name.trim() !== '' && !hidesQuestion({ question: name })));
  return { turn, ...(isKnown && { talk: JSON.stringify(names) }) };
}

/** What was asked and answered in a turn, out of every file that says it is this turn. The same talk can be recorded many times, so what all of them agree on is known. */
function agreed([first, ...others]: readonly SavedRun[]): Earlier | undefined {
  if (first === undefined || others.some(({ question }) => question !== first.question)) return undefined;
  const isSame = first.answer !== undefined && others.every(({ answer }) => answer === first.answer);
  return { question: first.question, ...(isSame && { answer: first.answer }) };
}

/** Finds out for every run what was asked before it. Where its own file does not hold that, the other files of the same conversation are used, by the numbers of their turns. */
export function withBefore(runs: readonly SavedRun[]): readonly SavedRun[] {
  const at = new Map<string, SavedRun[]>();
  const nameOf = (talk: string, turn: number): string => `${String(turn)} ${talk}`;
  const placed = runs.map((run) => ({ run, place: placeOf(run) }));
  for (const { run, place } of placed) if (place?.talk !== undefined) at.set(nameOf(place.talk, place.turn), [...(at.get(nameOf(place.talk, place.turn)) ?? []), run]);
  return placed.map(({ run, place }) => {
    if (place === undefined) return run;
    if (place.turn > longestTalk) return { ...run, before: [undefined] };
    const told = turnsIn(run.recording)?.map(saidIn);
    const elsewhere = (turn: number): readonly SavedRun[] => (place.talk === undefined ? [] : (at.get(nameOf(place.talk, turn)) ?? []));
    const before = Array.from({ length: place.turn - 1 }, (_, i) => told?.[i] ?? agreed(elsewhere(i + 1)));
    // Different questions can look the same once a part of them is hidden.
    return { ...run, before: before.map((one) => (one === undefined || hidesQuestion(one) ? undefined : one)) };
  });
}
