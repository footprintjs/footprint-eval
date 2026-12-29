import { asksIt, type Case } from '../expectation/index.js';
import { hidesQuestion, readAll } from '../recording/index.js';
import { nameFor } from './nameFor.js';

/**
 * One case for every question that your runs asked and that `known` does not have yet. Each expects `{ unknown: true }`, until you say what is right.
 * A question that came later in a conversation gets `after`, with what was asked before it. A run whose question was hidden or empty, or that has a turn before it in none of the files, gives none, because nobody could ask it again. Nor does a file that cannot be read: `evaluate` names those. When not one can be read, it throws.
 *
 * @param runs parsed files from AgentFootprint's `persistRecording`, in any order.
 */
export function casesFrom(runs: readonly unknown[], known: readonly Case[] = []): readonly Case[] {
  const { runs: read, refused } = readAll(runs);
  if (read.length === 0 && refused.length > 0) throw new TypeError(`none of these files can be read. The first one: ${refused[0]!.why}`);
  const taken = new Set(known.map(({ id }) => id));
  const fresh = read.filter((run) => [run, ...(run.before ?? [])].every((one) => one !== undefined && one.question.trim() !== '' && !hidesQuestion(one)) && !known.some((one) => asksIt(one, run) === 'yes'));
  const kinds = new Map(fresh.map(({ question, before = [] }) => [JSON.stringify([question, ...before.map((one) => one!.question)]), { question, after: before.map((one) => one!.question) }]));
  return [...kinds.values()].map(({ question, after }, _, all) => {
    const id = nameFor(question, taken);
    taken.add(id);
    // A first question says so only where the same words also came later. Otherwise both runs would belong to it.
    const isTwofold = [...known, ...all].some((one) => one.question === question && (one.after ?? []).length > 0);
    return { id, question, ...(isTwofold && { after }), expect: { unknown: true } };
  });
}
