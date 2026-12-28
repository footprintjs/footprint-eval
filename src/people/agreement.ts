import type { Verdicts } from '../judge/index.js';
import type { Cell } from '../strategy/index.js';
import { byPeople } from './peopleSaid.js';

/** An answer about which your people and the other judge say the opposite. */
export interface Apart {
  readonly caseId: string;
  readonly runId: string;
  readonly answer: string;
  readonly people: Cell;
  readonly other: Cell;
}

/** One column against what your people say about the same answers. The same answer to the same question counts once. */
export interface Agreement {
  readonly column: string;
  /** Answers that people call good, and how many of them the other judge calls good too. */
  readonly good: { readonly people: number; readonly same: number };
  /** The same for bad. This one shows whether the judge finds what is wrong. */
  readonly bad: { readonly people: number; readonly same: number };
  /** Answers about which one of the two could not tell. They are in no other number here. */
  readonly open: number;
  readonly apart: readonly Apart[];
}

/** How often does an AI judge, or any other column, agree with your people? It compares every column that has one of the same name from `peopleSaid` beside it. */
export function agreement({ cases }: Pick<Verdicts, 'cases'>): readonly Agreement[] {
  const names = [...new Set(cases.flatMap(({ runs }) => runs.flatMap(({ cells }) => cells.map(({ column }) => column))))];
  return names.filter((name) => names.includes(byPeople(name))).map((column) => {
    const pairs = new Map<string, Apart>();
    for (const { id: caseId, question, runs } of cases) {
      for (const { runId, answer, cells } of runs) {
        const [people, other] = [byPeople(column), column].map((name) => cells.find((cell) => cell.column === name));
        if (runId === undefined || answer === undefined || people === undefined || other === undefined) continue;
        pairs.set(JSON.stringify([question, answer, people.verdict, other.verdict]), { caseId, runId, answer, people, other });
      }
    }
    const all = [...pairs.values()];
    const both = all.filter(({ people, other }) => people.verdict !== 'cannot tell' && other.verdict !== 'cannot tell');
    const same = (verdict: Cell['verdict']) => {
      const said = both.filter(({ people }) => people.verdict === verdict);
      return { people: said.length, same: said.filter(({ other }) => other.verdict === verdict).length };
    };
    return { column, good: same('good'), bad: same('bad'), open: all.length - both.length, apart: both.filter(({ people, other }) => people.verdict !== other.verdict) };
  });
}
