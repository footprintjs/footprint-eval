import type { Verdicts } from '../judge/index.js';
import type { Cell, Verdict } from '../strategy/index.js';
import { byPeople } from './peopleSaid.js';

/** An answer about which your people and the other judge say the opposite. */
export interface Apart {
  readonly caseId: string;
  readonly runId: string;
  readonly answer: string;
  readonly people: Cell;
  readonly other: Cell;
}

/** Answers that your people call good, or bad, and what the other judge says about the same ones. */
export interface Compared {
  readonly people: number;
  /** It says the same. */
  readonly same: number;
  /** It cannot tell. A judge that gives no verdict does not agree, so these stay in `people`. */
  readonly cannotTell: number;
}

/** One column against what your people say. The same answer to the same question counts once, however many runs gave it. */
export interface Agreement {
  readonly column: string;
  readonly good: Compared;
  /** This one shows whether the judge finds what is wrong. */
  readonly bad: Compared;
  /** Answers that nobody has judged, or about which your people came to no verdict. They are in no other number here. */
  readonly noVerdict: number;
  readonly apart: readonly Apart[];
}

/** 0: the same as your people. 1: cannot tell. 2: the opposite. */
const distance = ({ people, other }: Apart): number => (other.verdict === people.verdict ? 0 : other.verdict === 'cannot tell' ? 1 : 2);

/** Every answer once. A judge that says different things about the same answer is taken at the one furthest from your people, so that this never flatters it. */
function answersIn(cases: Verdicts['cases'], column: string): readonly Apart[] {
  const found = new Map<string, Apart>();
  for (const { id: caseId, question, runs } of cases) {
    for (const { runId, answer, cells } of runs) {
      const [people, other] = [byPeople(column), column].map((name) => cells.find((cell) => cell.column === name));
      if (runId === undefined || answer === undefined || people === undefined || other === undefined) continue;
      const [place, one] = [JSON.stringify([question, answer]), { caseId, runId, answer, people, other }];
      const before = found.get(place);
      if (before === undefined || distance(one) > distance(before)) found.set(place, one);
    }
  }
  return [...found.values()];
}

/**
 * How often does an AI judge, or any other column, agree with your people? It compares every column that has one of the same name from `peopleSaid` beside it.
 * It goes by the name alone, so give both the same words.
 */
export function agreement({ cases }: Pick<Verdicts, 'cases'>): readonly Agreement[] {
  const names = [...new Set(cases.flatMap(({ runs }) => runs.flatMap(({ cells }) => cells.map(({ column }) => column))))];
  return names.filter((name) => names.includes(byPeople(name))).map((column) => {
    const all = answersIn(cases, column);
    const compared = (verdict: Verdict): Compared => {
      const [same, cannotTell, opposite] = [0, 1, 2].map((far) => all.filter((one) => one.people.verdict === verdict && distance(one) === far).length) as [number, number, number];
      return { people: same + cannotTell + opposite, same, cannotTell };
    };
    const judged = all.filter(({ people }) => people.verdict !== 'cannot tell');
    return { column, good: compared('good'), bad: compared('bad'), noVerdict: all.length - judged.length, apart: judged.filter((one) => distance(one) === 2) };
  });
}
