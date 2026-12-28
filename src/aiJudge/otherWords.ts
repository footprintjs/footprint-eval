import { meaning } from '../criteria/index.js';
import type { Verdicts } from '../judge/index.js';

/** An answer that the fixed rule calls wrong, and the judge right. */
export interface OtherWords {
  readonly caseId: string;
  readonly runId: string;
  readonly answer: string;
  /** What the fixed rule objects to. */
  readonly objection: string;
  /** Why the judge thinks that it is right after all. */
  readonly why: string;
}

/**
 * The answers that may be right in words the case did not foresee, found with the column `meaning`.
 * Read them. When you agree, change what the case expects: add the wording to `says`, or take one out of `neverSays`. Nothing is changed for you, because the judge can be wrong.
 */
export const inOtherWords = ({ cases }: Pick<Verdicts, 'cases'>): readonly OtherWords[] =>
  cases.flatMap(({ id, runs }) => runs.flatMap(({ runId, answer, cells }) => {
    const [rule, judge] = ['correctness', meaning.name].map((name) => cells.find(({ column }) => column === name));
    return rule?.verdict === 'bad' && judge?.verdict === 'good' ? [{ caseId: id, runId: runId!, answer: answer!, objection: rule.why, why: judge.why }] : [];
  }));
