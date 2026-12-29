import { stepsOf, type ModelStep, type SavedRun, type ToolStep } from '../recording/index.js';
import { costOf, type Prices } from './price.js';
import { unseenIn } from './unseen.js';

/** One call of a model, with what it cost when you gave a price for it. */
export interface PricedStep extends ModelStep {
  readonly dollars?: number;
}

/** What one run took until its answer. What the recording does not hold is absent, never 0. */
export interface RunNumbers {
  readonly runId: string;
  readonly question: string;
  readonly seconds?: number;
  readonly modelCalls?: number;
  readonly toolCalls?: number;
  /** Read, thought and written together, whether they went through a cache or not. */
  readonly tokens?: number;
  readonly dollars?: number;
  /** What its known steps cost, also when it came to no answer. `isAll` is false when the cost of something is not known. */
  readonly spent?: { readonly dollars: number; readonly isAll: boolean };
  /** It came to no answer, or was stopped before it was done. So it counts in no average, or it would look fast. */
  readonly leftOut?: true;
  /** Every call of a model and of a tool, in order. A run without an answer of its own has its steps too, but only `spent` of the numbers above. */
  readonly steps: readonly (PricedStep | ToolStep)[];
  /** Why a number above is absent, or why the cost of its steps is not all of it. */
  readonly notKnown: readonly string[];
}

const isModel = (step: PricedStep | ToolStep): step is PricedStep => step.kind === 'model';
/** The sum, or nothing when a part of it is missing. */
const sumOf = (parts: readonly (number | undefined)[]): number | undefined => (parts.length > 0 && parts.every((part) => part !== undefined) ? parts.reduce((sum, part) => sum + part, 0) : undefined);
/** Leaves out what is not known, so that nobody takes it for a number. */
const known = <Bag extends Readonly<Record<string, unknown>>>(bag: Bag) => Object.fromEntries(Object.entries(bag).filter(([, value]) => value !== undefined)) as { [Key in keyof Bag]?: Exclude<Bag[Key], undefined> };

/** How long the run took until its answer, by AgentFootprint's own clock. */
function secondsOf({ recording: { events } }: SavedRun): number | undefined {
  const { durationMs } = (events.find(({ type }) => type === 'agentfootprint.agent.turn_end')?.payload ?? {}) as { durationMs?: unknown };
  return typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs >= 0 ? durationMs / 1000 : undefined;
}

/** Reads what one run took. A run that is not whole says nothing, because what is missing would look like speed. */
export function tookOf(run: SavedRun, prices?: Prices): RunNumbers {
  const { id: runId, question, recording: { events } } = run;
  if (!run.whole) return { runId, question, steps: [], notKnown: ['the recording is not whole, so nothing of it counts here'] };
  const why = new Set<string>();
  const steps = stepsOf(events).map((step): PricedStep | ToolStep => {
    if (step.kind === 'tool') return step;
    if (step.tokens === undefined) why.add('a model call has no token counts');
    const cost = prices && costOf(step, prices);
    if (cost === undefined) return step;
    if ('dollars' in cost) return { ...step, dollars: cost.dollars };
    why.add(cost.why);
    return step;
  });
  const [models, unseen] = [steps.filter(isModel), unseenIn(run)];
  if (models.length === 0) why.add('no model call is recorded');
  for (const one of unseen.why) why.add(one);
  // What is not among the steps has no number, so no sum with it is known.
  const parts: readonly PricedStep[] = unseen.why.length === 0 ? models : [...models, { kind: 'model' }];
  const dollars = prices && sumOf(parts.map((part) => part.dollars));
  const spent = prices && { spent: { dollars: models.reduce((sum, part) => sum + (part.dollars ?? 0), 0), isAll: dollars !== undefined } };
  // Neither of these did the whole work, and would look fast.
  const unfinished = run.stoppedEarly ? 'the agent was stopped before it was done, so only the cost counts' : events.some(({ type }) => type === 'agentfootprint.agent.turn_end') ? undefined : 'there is no answer, so only the cost counts';
  if (unfinished !== undefined) return { runId, question, ...spent, leftOut: true, steps, notKnown: [unfinished, ...why] };
  const seconds = secondsOf(run);
  if (seconds === undefined) why.add('the time is not recorded');
  const numbers = known({
    seconds,
    modelCalls: models.length === 0 || unseen.calls === undefined ? undefined : models.length + unseen.calls,
    toolCalls: steps.length - models.length,
    tokens: sumOf(parts.map(({ tokens }) => tokens && Object.values(tokens).reduce((sum, count) => sum + count, 0))),
    dollars,
  });
  return { runId, question, ...numbers, ...spent, steps, notKnown: [...why] };
}
