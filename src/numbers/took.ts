import { isCount, stepsOf, type ModelStep, type SavedRun, type ToolStep } from '../recording/index.js';
import { costOf, uncounted, type Prices } from './price.js';
import { unseenIn } from './unseen.js';

/** One call of a model, with what it cost when you gave a price for it. */
export interface PricedStep extends ModelStep {
  readonly dollars?: number;
}

/** What is counted in every run, and compared between two versions. */
export type Measure = 'seconds' | 'modelCalls' | 'toolCalls' | 'tokens' | 'dollars';

/** What one run took until its answer. What the recording does not hold is absent, never 0. */
export interface RunNumbers {
  readonly runId: string;
  readonly question: string;
  /** What was asked before it in the same conversation, in order, and `null` for a turn that nobody knows. Absent when nothing was, or when the file does not say. */
  readonly after?: readonly (string | null)[];
  readonly seconds?: number;
  readonly modelCalls?: number;
  readonly toolCalls?: number;
  /** Read, thought and written together, whether they went through a cache or not. */
  readonly tokens?: number;
  readonly dollars?: number;
  /** What its known steps cost, also when it came to no answer. `isAll` is false when the cost of something is not known. */
  readonly spent?: { readonly dollars: number; readonly isAll: boolean };
  /** Only when it came to no answer, or was stopped before it was done: what is known of what it had taken by then. Nobody knows what the rest would have taken. */
  readonly atLeast?: { readonly [What in Measure]?: number };
  /** Every call of a model and of a tool, in order. A run without an answer of its own has its steps too, but only `spent` of the numbers above. */
  readonly steps: readonly (PricedStep | ToolStep)[];
  /** Why a number above is absent, or why the cost of its steps is not all of it. */
  readonly notKnown: readonly string[];
}

const isModel = (step: PricedStep | ToolStep): step is PricedStep => step.kind === 'model';
/** The sum, or nothing when a part of it is missing. */
const sumOf = (parts: readonly (number | undefined)[]): number | undefined => (parts.length > 0 && parts.every((part) => part !== undefined) ? parts.reduce((sum, part) => sum + part, 0) : undefined);
/** Read, thought and written together. */
const allIn = (tokens: ModelStep['tokens']): number | undefined => tokens && Object.values(tokens).reduce((sum, count) => sum + count, 0);
/** Leaves out what is not known, so that nobody takes it for a number. */
const known = <Bag extends Readonly<Record<string, unknown>>>(bag: Bag) => Object.fromEntries(Object.entries(bag).filter(([, value]) => value !== undefined)) as { [Key in keyof Bag]?: Exclude<Bag[Key], undefined> };

/** How long the run went on, also without an answer: until the last thing that is recorded. The clock of a run starts again after a wait for a person, and only the time of day knows how long that was. */
function lastedIn({ recording: { events } }: SavedRun): number {
  const read = (clock: 'runOffsetMs' | 'wallClockMs'): readonly number[] => events.flatMap(({ meta }) => (isCount(meta?.[clock]) ? [meta[clock]] : []));
  const times = read('wallClockMs');
  return read('runOffsetMs').reduce((most, one) => Math.max(most, one), (times.at(-1) ?? 0) - (times[0] ?? 0)) / 1000;
}

const answered = 'agentfootprint.agent.turn_end';
/** Did it come to an answer? An agent inside a whole flowchart can have one while the flowchart has none. */
const hasEnded = ({ flowchart, recording: { events } }: SavedRun): boolean => flowchart?.hasEnded ?? events.some(({ type }) => type === answered);

/** How long the run took until its answer, by AgentFootprint's own clock. Agents that work side by side share that time. */
function secondsOf({ flowchart, recording: { events } }: SavedRun): number | undefined {
  const { durationMs } = flowchart ? { durationMs: flowchart.milliseconds } : ((events.find(({ type }) => type === answered)?.payload ?? {}) as { durationMs?: unknown });
  return isCount(durationMs) ? durationMs / 1000 : undefined;
}

/** Reads what one run took. A run that is not whole says nothing, because what is missing would look like speed. */
export function tookOf(run: SavedRun, prices?: Prices): RunNumbers {
  const { id, question, before = [], recording: { events } } = run;
  const asked = { runId: id, question, ...(before.length > 0 && { after: before.map((one) => one?.question ?? null) }) };
  if (!run.whole) return { ...asked, steps: [], notKnown: ['the recording is not whole, so nothing of it counts here'] };
  const why = new Set<string>(before.includes(undefined) ? ['it is not known what was asked before, so this is not compared with another version'] : []);
  const steps = stepsOf(events).map((step): PricedStep | ToolStep => {
    if (step.kind === 'tool') return step;
    if (step.tokens === undefined) why.add(uncounted(step));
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
  const unknownRest = 'and nobody knows what the rest would have taken';
  const unfinished = !hasEnded(run) ? `there is no answer, ${unknownRest}` : run.stoppedEarly ? `${run.flowchart ? 'an agent inside' : 'the agent'} was stopped before it was done, ${unknownRest}` : undefined;
  if (unfinished !== undefined) {
    const tokensSoFar = models.reduce((sum, { tokens }) => sum + (allIn(tokens) ?? 0), 0);
    const atLeast = { seconds: secondsOf(run) ?? lastedIn(run), modelCalls: models.length + (unseen.calls ?? 0), toolCalls: steps.length - models.length, tokens: tokensSoFar, ...(spent && { dollars: spent.spent.dollars }) };
    return { ...asked, ...spent, atLeast, steps, notKnown: [unfinished, ...why] };
  }
  const seconds = secondsOf(run);
  if (seconds === undefined) why.add('the time is not recorded');
  const numbers = known({
    seconds,
    modelCalls: models.length === 0 || unseen.calls === undefined ? undefined : models.length + unseen.calls,
    toolCalls: steps.length - models.length,
    tokens: sumOf(parts.map(({ tokens }) => allIn(tokens))),
    dollars,
  });
  return { ...asked, ...numbers, ...spent, steps, notKnown: [...why] };
}
