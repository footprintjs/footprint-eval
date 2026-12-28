import { admitColumn, type JudgeColumn } from '../criteria/index.js';
import { telling, type Strategy } from '../strategy/index.js';
import type { Heard, Voice } from './chart.js';
import { elsewhere } from './elsewhere.js';
import { InvalidPeopleError } from './error.js';
import { placeOf } from './file.js';
import { markOf, wordsOf } from './marks.js';
import { areJudged, readReturned } from './returned.js';
import { peopleOf } from './settle.js';

/** Makes a strategy out of a column, with the verdicts of your people. */
export interface People {
  (column: JudgeColumn): Strategy;
  /** Everybody whose file was read. Some of them may have judged only answers that are not there any more. */
  readonly names: readonly string[];
}

/** The column of your people stands beside the one of an AI judge, so it needs a name of its own. */
export const byPeople = (column: string): string => `${column} (people)`;

function groupedBy(voices: readonly Voice[], mark: 'answer' | 'question'): ReadonlyMap<string, readonly Voice[]> {
  const groups = new Map<string, Voice[]>(voices.map((one) => [one[mark], []]));
  for (const one of voices) groups.get(one[mark])!.push(one);
  return groups;
}

/** Reads the files that came back from `askPeople`, and gives you what your people said, for the `strategies` of `evaluate` and `compareVersions`. */
export async function peopleSaid(files: readonly unknown[]): Promise<People> {
  const read = readReturned(files, 'verdicts', areJudged);
  // Loaded only now, so that opening this door loads nothing big.
  const [{ settleChart }, { runChart }] = await Promise.all([import('./chart.js'), import('../running/index.js')]);
  const { state: { people: names, settled } } = await runChart<Heard>(settleChart(read));
  const at = new Map(settled.map((one) => [one.place, one]));
  // A question or a column's name that is wrong in one file can only spoil the remark about that person, and never a verdict.
  const voices = settled.flatMap((one) => one.voices);
  const [byAnswer, byQuestion] = [groupedBy(voices, 'answer'), groupedBy(voices, 'question')];

  const strategyOf = (about: JudgeColumn): Strategy => {
    const column = admitColumn(about, InvalidPeopleError);
    const words = wordsOf(column);
    return {
      name: byPeople(column.name),
      sameEveryTime: true,
      judge: telling(({ question, answer }) => {
        const answerMark = markOf(question, answer);
        const here = at.get(placeOf({ answer: answerMark, words }));
        const { verdict, why } = here?.opinion ?? { verdict: 'cannot tell', why: 'nobody has judged this answer' };
        const old = elsewhere(here?.voices ?? [], { answer: byAnswer.get(answerMark) ?? [], question: byQuestion.get(markOf(question)) ?? [] }, column.name);
        return { verdict, why: [why, ...old.map(({ people, what }) => `${peopleOf(people)} judged ${what}, and that does not count`)].join('. '), ...(old.length > 0 && { notCounted: old.map(({ what }) => `somebody judged ${what}`) }) };
      }),
    };
  };
  return Object.assign(strategyOf, { names });
}
