import { admitCases, type Case } from '../expectation/index.js';
import { EACH, judgeChart, type Verdicts } from '../judge/index.js';
import { readAll } from '../recording/index.js';
import { runChart } from './runChart.js';

export interface Evaluation extends Verdicts {
  /** How one case got its result, told from the evaluation's own record. */
  readonly why: (caseId: string) => readonly string[];
}

/**
 * Judges saved runs against questions whose answers you know.
 * It reads files only: no agent, no model and no network.
 *
 * @param input.runs parsed files from AgentFootprint's `persistRecording`, in any order.
 */
export async function evaluate(input: { readonly cases: readonly Case[]; readonly runs: readonly unknown[] }): Promise<Evaluation> {
  admitCases(input.cases);
  const { state, tell } = await runChart<{ verdicts: Verdicts }>(judgeChart({ cases: input.cases, ...readAll(input.runs) }));
  const judged = state.verdicts.cases.flatMap(({ runs }) => runs);
  return { ...state.verdicts, why: (caseId) => judged.flatMap((one, i) => (one.caseId === caseId ? tell(`${EACH}~${String(i)}/`) : [])) };
}
