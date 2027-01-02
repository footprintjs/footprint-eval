import { admitCases, type Case } from '../expectation/index.js';
import type { LookItem, Verdicts } from '../judge/index.js';
import { mixUpsIn, type MixUp } from '../mixUp/index.js';
import type { Prices, WithNumbers } from '../numbers/index.js';
import { ownNumbers, type WithOwnNumbers } from '../ownNumbers/index.js';
import { readAll } from '../recording/index.js';
import { linesOf } from '../report/index.js';
import { admitStrategies, type Strategy, type ToldCell } from '../strategy/index.js';
import { countWith } from './countWith.js';

export interface Evaluation extends Verdicts, WithNumbers, WithOwnNumbers {
  /** Files that describe an agent that was built otherwise than in most of the others. They were judged all the same. */
  readonly mixUps: readonly MixUp[];
  /** How one case got its result, and what every strategy said, told from the evaluation's own record. Long texts are cut there. The cells keep all of them. */
  readonly why: (caseId: string) => readonly string[];
}

/** The strategies you bring, for both functions. */
export interface Bring {
  /** Your own ways to judge. Each fills a column beside correctness and honesty, and none changes what is right. */
  readonly strategies?: readonly Strategy[];
  /** How many looks run at the same time, 8 unless you say otherwise. Fewer when an AI judge runs into the limits of its provider. */
  readonly atOnce?: number;
  /**
   * `true` also gives back what the runs took: time, calls and tokens, with every step. With `{ price }`, which names your models, dollars too.
   * The numbers never change what is right. The steps hold what your tools were asked for.
   */
  readonly numbers?: boolean | { readonly price: Prices };
}

/** How many looks run at the same time when nobody says otherwise. */
export const usualAtOnce = 8;

/**
 * Judges saved runs against your questions, and what a right answer to each of them is.
 * It reads files only and calls no agent, no model and no network. Only a strategy you bring may do so.
 *
 * @param input.runs parsed files from AgentFootprint's `persistRecording`, in any order.
 */
export async function evaluate(input: { readonly cases: readonly Case[]; readonly runs: readonly unknown[] } & Bring): Promise<Evaluation> {
  const { runs, strategies = [], atOnce = usualAtOnce } = input;
  const cases = admitCases(input.cases);
  const own = admitStrategies(strategies, atOnce);
  const count = countWith(input.numbers, cases);
  const read = readAll(runs);
  // Loaded only now, so that a program that never judges does not wait for it.
  const [{ EACH, judgeChart, LOOKS }, { runChart }] = await Promise.all([import('../judge/index.js'), import('../running/index.js')]);
  const { state, tell } = await runChart<{ verdicts: Verdicts; looks: readonly LookItem[]; cells: readonly ToldCell[] }>(judgeChart({ cases, ...read, strategies: own, atOnce }));
  const stepsOf = (step: string, i: number) => (step === LOOKS ? (state.cells[i]?.steps ?? []).map((line) => `  ${line}`) : []);
  const partsOf = (step: string, all: readonly { readonly caseId: string }[], caseId: string) => all.flatMap((one, i) => (one.caseId === caseId ? [...tell(`${step}~${String(i)}/`), ...stepsOf(step, i)].map((line) => linesOf([line])) : []));
  const judged = state.verdicts.cases.flatMap(({ runs: mine }) => mine);
  const counted = ownNumbers(state.verdicts.cases, own);
  return { ...state.verdicts, ...(counted.length > 0 && { ownNumbers: counted }), mixUps: mixUpsIn(read, state.verdicts.cases), ...(count && { numbers: count(read) }), why: (caseId) => [...partsOf(EACH, judged, caseId), ...partsOf(LOOKS, state.looks, caseId)] };
}
