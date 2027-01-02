import { placesIn } from './places.js';
import { isCount, tokensOf, type Tokens } from './tokens.js';
import type { RecordedEvent } from './types.js';
import { didWork, type ToolEvent } from './worked.js';

interface Placed {
  /** Which agent or call it was inside a whole flowchart, for example `step-1`. Absent in a run of one agent. */
  readonly at?: string;
}

/** One call of a model. What the recording does not hold is absent, never 0. */
export interface ModelStep extends Placed {
  readonly kind: 'model';
  /** Absent when another one than the first answered: the recording does not say which. */
  readonly model?: string;
  readonly tokens?: Tokens;
  /** There are counts, but nobody can tell whether the input holds what went through a cache. So there are no `tokens`. */
  readonly isUnclear?: true;
  /** Set when AgentFootprint asked for itself, and not for the next step of the agent: to shorten a memory, or to choose a skill. */
  readonly helps?: 'memory' | 'skill';
  /** Absent when the call was made again: only the time of all tries together is recorded. */
  readonly milliseconds?: number;
}

/** One call of a tool. */
export interface ToolStep extends Placed {
  readonly kind: 'tool';
  readonly tool: string;
  /** What the model asked it for. */
  readonly input?: unknown;
  readonly milliseconds?: number;
  /** `no result`: it started and never ended, for example because it waits for a person, or because the run crashed before. */
  readonly end: 'worked' | 'failed' | 'no result';
}

export type Step = ModelStep | ToolStep;

type Open<One> = { -readonly [Key in keyof One]: One[Key] };
type Bag = Readonly<Record<string, unknown>>;

const start = 'agentfootprint.';
const bagOf = (value: unknown): Bag => (typeof value === 'object' && value !== null ? (value as Bag) : {});
const timeOf = ({ durationMs }: Bag): { milliseconds?: number } => (isCount(durationMs) ? { milliseconds: durationMs } : {});
const modelOf = ({ model }: Bag): Open<ModelStep> => ({ kind: 'model', ...(typeof model === 'string' && { model }) });

/** The same model is asked again, or another one, between the start of a call and its end. */
function triesAgain(type: string, { action, kind }: Bag): 'same' | 'other' | undefined {
  if (type === `${start}error.retried`) return 'same';
  if (type === `${start}reliability.retried`) return action === 'retry' ? 'same' : 'other';
  return type === `${start}fallback.triggered` && kind === 'provider' ? 'other' : undefined;
}

/** Calls that AgentFootprint makes for itself. They leave no start and no end, but a word in another event. */
function helpersOf(type: string, payload: Bag): readonly ModelStep[] {
  if (type === `${start}memory.strategy_applied`) {
    const { summarizerCalled, usage, ...rest } = bagOf(payload['scoreEvidence']);
    // Only what was read and written is kept here. A Gemini model counts its thinking beside that, so its tokens are not known.
    const isLess = /gemini/i.test(String(rest['model']));
    return summarizerCalled === true ? [{ ...modelOf(rest), helps: 'memory', ...(!isLess && tokensOf(usage)) }] : [];
  }
  if (type !== `${start}skill.turn_routed`) return [];
  // It says that a model was asked, but not which one, and not whether it had to be asked twice.
  const classifier: readonly ModelStep[] = payload['scorer'] === 'llm-classifier' ? [{ kind: 'model', helps: 'skill' }] : [];
  return payload['decider'] === undefined ? classifier : [...classifier, { ...modelOf(bagOf(payload['decider'])), helps: 'skill' }];
}

/** Every call of a model and of a tool, in the order in which they started. AgentFootprint's recorder has put them in order and timed them. */
export function stepsOf(events: readonly RecordedEvent[]): readonly Step[] {
  const steps: Step[] = [];
  const placeOf = placesIn(events);
  // The newest call with an id counts, because some models number their calls anew in every reply. So do two agents that work side by side.
  const tools = new Map<string, Open<ToolStep>>();
  const models = new Map<unknown, { step: Open<ModelStep>; provider: unknown; tries: number }>();
  for (const one of events) {
    const { type, payload, meta } = one;
    const [event, id, { at }] = [bagOf(payload), meta?.runtimeStageId, placeOf(one)];
    const open = models.get(id);
    const call = JSON.stringify([at, event['toolCallId']]);
    const add = <One extends Step>(step: One): One => { const placed = at === '' ? step : { ...step, at }; steps.push(placed); return placed; };
    for (const step of helpersOf(type, event)) add(step);
    if (type === `${start}stream.llm_start`) models.set(id, { step: add(modelOf(event)), provider: event['provider'], tries: 1 });
    const again = open && triesAgain(type, event);
    // Every try is a call of its own and may have cost something. Only one that a circuit breaker held back never left.
    if (again !== undefined && event['errorKind'] !== 'circuit-open') Object.assign(open!, { tries: open!.tries + 1, step: add(modelOf(open!.step)) });
    if (again === 'other') {
      delete open!.step.model;
      open!.provider = event['fallback'];
    }
    // Your own function gave the answer, so its counts are not those of the call before it.
    if (type === `${start}reliability.recovered` && event['recoveredVia'] === 'fallback') models.delete(id);
    if (type === `${start}stream.llm_end` && open !== undefined) {
      Object.assign(open.step, tokensOf(event['usage'], open.provider), open.tries === 1 && timeOf(event));
      models.delete(id);
    }
    if (type === `${start}stream.tool_start` && typeof event['toolName'] === 'string') tools.set(call, add<Open<ToolStep>>({ kind: 'tool', tool: event['toolName'], ...(event['args'] !== undefined && { input: event['args'] }), end: 'no result' }));
    const ended = type === `${start}stream.tool_end` ? tools.get(call) : undefined;
    if (ended !== undefined) Object.assign(ended, timeOf(event), { end: didWork(event as ToolEvent) ? 'worked' : 'failed' });
  }
  return steps;
}
