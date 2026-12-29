import { asksIt, conflictsOf, inputFit, misfits, unusedTools, whyNotIt, type Case } from '../expectation/index.js';
import type { Honesty } from '../honesty/index.js';
import { workedCalls, type SavedRun } from '../recording/index.js';
import { sameWords } from '../wording/index.js';
import type { Facts, RuleName } from './rules.js';

/** One case and one of its runs, ready to be judged. */
export interface Item {
  readonly caseId: string;
  readonly runId?: string;
  readonly answer?: string;
  readonly honesty?: Honesty;
  readonly facts: Facts;
  /** For the rules that can say more than their label: what exactly was found. */
  readonly details: Partial<Record<RuleName, string>>;
}

/** Every case with every run that asked its question. A case nobody asked gets an item too, so it is never forgotten. */
export function itemsOf(cases: readonly Case[], runs: readonly SavedRun[]): readonly Item[] {
  const varies = !alwaysTheSame(runs);
  return cases.flatMap((one): Item[] => {
    const against = conflictsOf(one, cases);
    const conflicts = against.length > 0;
    const details = { 'cases-conflict': `it cannot be right together with ${against.join(' and ')}` };
    const mine = runs.map((run) => ({ run, isIt: asksIt(one, run) })).filter(({ isIt }) => isIt !== 'no');
    if (mine.length === 0) {
      // With the same words after something else, "no run asks this" would send people looking for a typing mistake.
      const near = runs.find(({ question }) => question === one.question);
      return [{ caseId: one.id, facts: { conflicts, hasRun: false }, details: { ...details, ...(near && { 'no-run': whyNotIt(one, near) }) } }];
    }
    return mine.map(({ run, isIt }) => itemOf(one, run, { conflicts, varies, knowsBefore: isIt === 'yes' }, isIt === 'yes' ? details : { ...details, 'turn-missing': whyNotIt(one, run) }));
  });
}

function itemOf(one: Case, run: SavedRun, shared: Pick<Facts, 'conflicts'> & { varies: boolean; knowsBefore: boolean }, details: Item['details']): Item {
  const { answer } = run;
  const wrong = answer === undefined ? undefined : misfits(one.expect, answer);
  const unused = unusedTools(one.expect, run.toolsUsed);
  const input = inputFit(one.expect, workedCalls(run.recording.events));
  return {
    caseId: one.id,
    runId: run.id,
    ...(answer !== undefined && { answer }),
    facts: {
      ...shared,
      hasRun: true,
      whole: run.whole,
      failed: run.failed,
      ownWords: run.ownWords,
      answered: answer !== undefined,
      ...(answer !== undefined && { spoke: answer.trim() !== '' }),
      finished: !run.stoppedEarly,
      ...(one.expect.unknown ? { isOpen: true } : { ...(wrong !== undefined && { fits: wrong.length === 0 }), usedTools: unused.length === 0, input: input?.fit ?? 'yes' }),
    },
    details: { ...details, ...(one.expect.unknown && { 'stopped-early': 'the agent was stopped before it was done' }), 'does-not-fit': wrong?.join(', and ') ?? '', 'tool-not-used': `${unused.join(' and ')} did not both run and work`, ...(input && { 'other-input': input.why, 'input-not-known': input.why }) },
  };
}

/**
 * Adds what each run's own record says about its answer. Only this check needs AgentFootprint,
 * which takes longer to load than everything else together. So it is loaded here, and only when there is a run.
 */
export async function withHonesty(items: readonly Item[], runs: readonly SavedRun[]): Promise<readonly Item[]> {
  if (items.every(({ runId }) => runId === undefined)) return items;
  const { honestyOf } = await import('../honesty/index.js');
  const recordings = new Map(runs.map(({ id, recording }) => [id, recording]));
  return items.map((item) => (item.runId === undefined ? item : { ...item, honesty: honestyOf(recordings.get(item.runId)!) }));
}

/** At least two different questions, and one and the same answer to all of them. */
function alwaysTheSame(runs: readonly SavedRun[]): boolean {
  const answers = runs.flatMap(({ answer }) => (answer === undefined ? [] : [answer]));
  const questions = new Set(runs.filter(({ answer }) => answer !== undefined).map(({ question }) => question));
  return questions.size > 1 && answers.every((answer) => sameWords(answer, answers[0]!));
}
