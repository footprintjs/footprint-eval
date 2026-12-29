import { stepsOf, type ModelStep, type SavedRun, type ToolStep } from '../recording/index.js';
import { costOf, type Prices } from './price.js';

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
  /** Read and written together, whether they went through a cache or not. */
  readonly tokens?: number;
  readonly dollars?: number;
  /** What all its known steps cost, also when it came to no answer. `isAll` is false when the cost of a step is not known. */
  readonly spent?: { readonly dollars: number; readonly isAll: boolean };
  /** Every call of a model and of a tool, in order. A run that broke off has its steps too, but only `spent` of the numbers above. */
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

/**
 * AgentFootprint can shorten a long conversation with an extra model call. It keeps the tokens of that call in the state of the run and not among its steps,
 * and does not say which model it was. So the run says that its tokens are not known.
 */
function summariesIn({ recording: { snapshot } }: SavedRun): number {
  const { compactions } = ((snapshot as { sharedState?: unknown } | undefined)?.sharedState ?? {}) as { compactions?: unknown };
  return Array.isArray(compactions) ? compactions.filter((one: { summarizerTokens?: unknown } | null) => one?.summarizerTokens !== undefined).length : 0;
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
  const [models, summaries] = [steps.filter(isModel), summariesIn(run)];
  if (models.length === 0) why.add('no model call is recorded');
  if (summaries > 0) why.add('a summary of the conversation was written, and its tokens are not among the steps');
  // A call that is not among the steps has no number, so no sum with it is known.
  const parts = [...models, ...Array.from({ length: summaries }, (): PricedStep => ({ kind: 'model' }))];
  const dollars = prices && sumOf(parts.map((part) => part.dollars));
  const spent = prices && { spent: { dollars: models.reduce((sum, part) => sum + (part.dollars ?? 0), 0), isAll: dollars !== undefined } };
  if (!events.some(({ type }) => type === 'agentfootprint.agent.turn_end')) return { runId, question, ...spent, steps, notKnown: ['there is no answer, so only the cost counts', ...why] };
  const seconds = secondsOf(run);
  if (seconds === undefined) why.add('the time is not recorded');
  const numbers = known({
    seconds,
    modelCalls: models.length === 0 ? undefined : parts.length,
    toolCalls: steps.length - models.length,
    tokens: sumOf(parts.map(({ tokens }) => tokens && tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite)),
    dollars,
  });
  return { runId, question, ...numbers, ...spent, steps, notKnown: [...why] };
}
