import { admitColumn, type JudgeColumn } from '../criteria/index.js';
import { telling, type Strategy } from '../strategy/index.js';
import type { Heard, Settled } from './chart.js';
import { elsewhere } from './elsewhere.js';
import { InvalidPeopleError } from './error.js';
import { markOf, wordsOf } from './marks.js';
import { isJudged, readReturned } from './returned.js';
import { peopleOf } from './settle.js';

/** Makes a strategy out of a column, with the verdicts of your people. */
export interface People {
  (column: JudgeColumn): Strategy;
  /** Everybody whose file was read. Some of them may have judged only answers that are not there any more. */
  readonly names: readonly string[];
}

/** The column of your people stands beside the one of an AI judge, so it needs a name of its own. */
export const byPeople = (column: string): string => `${column} (people)`;

/** Reads the files that came back from `askPeople`, and gives you what your people said, for the `strategies` of `evaluate` and `compareVersions`. */
export async function peopleSaid(files: readonly unknown[]): Promise<People> {
  const read = readReturned(files, 'verdicts', isJudged);
  // Loaded only now, so that opening this door loads nothing big.
  const [{ settleChart }, { runChart }] = await Promise.all([import('./chart.js'), import('../running/index.js')]);
  const { state: { people: names, settled } } = await runChart<Heard>(settleChart(read));
  const byQuestion = new Map<string, Settled[]>(settled.map(({ question }) => [question, []]));
  for (const one of settled) byQuestion.get(one.question)!.push(one);

  const strategyOf = (about: JudgeColumn): Strategy => {
    const column = admitColumn(about, InvalidPeopleError);
    const words = wordsOf(column);
    return {
      name: byPeople(column.name),
      sameEveryTime: true,
      judge: telling(({ question, answer }) => {
        const [all, mark] = [byQuestion.get(markOf(question)) ?? [], markOf(question, answer)];
        const { verdict, why } = all.find((one) => one.answer === mark && one.words === words)?.opinion ?? { verdict: 'cannot tell', why: 'nobody has judged this answer' };
        const old = elsewhere(all, { answer: mark, column: column.name, words });
        return { verdict, why: [why, ...old.map(({ people, what }) => `${peopleOf(people)} judged ${what}, and that does not count`)].join('. '), ...(old.length > 0 && { notCounted: old.map(({ what }) => `somebody judged ${what}`) }) };
      }),
    };
  };
  return Object.assign(strategyOf, { names });
}
