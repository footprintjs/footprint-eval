import type { Case } from '../expectation/index.js';
import { hidesQuestion, readAll } from '../recording/index.js';
import { nameFor } from './nameFor.js';

/**
 * One case for every question that your runs asked and that `known` does not have yet. Each expects `{ unknown: true }`, until you say what is right.
 * A run whose question was hidden or empty gives none, because nobody could ask it again. Nor does a file that cannot be read: `evaluate` names those. When not one can be read, it throws.
 *
 * @param runs parsed files from AgentFootprint's `persistRecording`, in any order.
 */
export function casesFrom(runs: readonly unknown[], known: readonly Case[] = []): readonly Case[] {
  const { runs: read, refused } = readAll(runs);
  if (read.length === 0 && refused.length > 0) throw new TypeError(`none of these files can be read. The first one: ${refused[0]!.why}`);
  const asked = new Set(read.filter((run) => run.question.trim() !== '' && !hidesQuestion(run)).map(({ question }) => question));
  for (const { question } of known) asked.delete(question);
  const taken = new Set(known.map(({ id }) => id));
  return [...asked].map((question) => {
    const id = nameFor(question, taken);
    taken.add(id);
    return { id, question, expect: { unknown: true } };
  });
}
