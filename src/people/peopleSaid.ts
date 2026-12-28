import { admitColumn, type JudgeColumn } from '../criteria/index.js';
import type { Opinion, Strategy } from '../strategy/index.js';
import type { Heard, Settled } from './chart.js';
import { InvalidPeopleError } from './error.js';
import { markOf, wordsOf } from './marks.js';
import { isJudged, readReturned } from './returned.js';

/** Makes a strategy out of a column, with the verdicts of your people. */
export interface People {
  (column: JudgeColumn): Strategy;
  /** Everybody whose file counted. */
  readonly names: readonly string[];
}

/** The column of your people stands beside the one of an AI judge, so it needs a name of its own. */
export const byPeople = (column: string): string => `${column} (people)`;

/** Why nobody judged this answer, as far as the files show. An old verdict never counts for a new answer, but it is not hidden either. */
function nobody(settled: readonly Settled[], { name }: JudgeColumn, words: string, question: string, answer: string): string {
  const none = 'nobody has judged this answer';
  if (settled.some((one) => one.answer === answer && one.column === name)) return `${none} by the words that "${name}" has now, only by other ones`;
  if (settled.some((one) => one.question === question && one.words === words)) return `${none}, only another one to the same question`;
  return none;
}

/** Reads the files that came back from `askPeople`, and gives you what your people said, for the `strategies` of `evaluate` and `compareVersions`. */
export async function peopleSaid(files: readonly unknown[]): Promise<People> {
  const read = readReturned(files, 'verdicts', isJudged);
  // Loaded only now, so that opening this door loads nothing big.
  const [{ settleChart }, { runChart }] = await Promise.all([import('./chart.js'), import('../running/index.js')]);
  const { state: { people: names, settled } } = await runChart<Heard>(settleChart(read));
  const at = new Map(settled.map(({ answer, words, opinion }) => [JSON.stringify([answer, words]), opinion]));

  const strategyOf = (about: JudgeColumn): Strategy => {
    const column = admitColumn(about, InvalidPeopleError);
    const words = wordsOf(column);
    return {
      name: byPeople(column.name),
      sameEveryTime: true,
      judge: ({ question, answer }): Opinion => at.get(JSON.stringify([markOf(question, answer), words])) ?? { verdict: 'cannot tell', why: nobody(settled, column, words, markOf(question), markOf(question, answer)) },
    };
  };
  return Object.assign(strategyOf, { names });
}
