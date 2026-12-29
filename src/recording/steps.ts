import type { RecordedEvent } from './types.js';
import { didWork, type ToolEvent } from './worked.js';

/** What the provider counted for one model call. `input` is what it read anew, `cacheRead` and `cacheWrite` what went through its cache. */
export interface Tokens {
  readonly input: number;
  readonly output: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
  /** Reported apart by some providers. Whether `output` holds it already differs between them. */
  readonly thinking: number;
}

/** One call of a model. What the recording does not hold is absent, never 0. */
export interface ModelStep {
  readonly kind: 'model';
  readonly model?: string;
  readonly tokens?: Tokens;
  readonly milliseconds?: number;
}

/** One call of a tool. */
export interface ToolStep {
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
type Payload = ToolEvent & { readonly model?: unknown; readonly usage?: unknown; readonly durationMs?: unknown; readonly args?: unknown };

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const timeOf = ({ durationMs }: Payload): { milliseconds?: number } => (isCount(durationMs) ? { milliseconds: durationMs } : {});

/** A model that read or wrote nothing was not counted: some providers send 0 when they do not know. */
function tokensOf(usage: unknown): { tokens?: Tokens } {
  const { input, output, cacheRead = 0, cacheWrite = 0, thinking = 0 } = (usage ?? {}) as Partial<Record<keyof Tokens, unknown>>;
  if (![input, output, cacheRead, cacheWrite, thinking].every(isCount)) return {};
  const tokens = { input, output, cacheRead, cacheWrite, thinking } as Tokens;
  return tokens.input + tokens.cacheRead + tokens.cacheWrite > 0 && tokens.output > 0 ? { tokens } : {};
}

/** Every call of a model and of a tool, in the order in which they started. AgentFootprint's recorder has put them in order and timed them. */
export function stepsOf(events: readonly RecordedEvent[]): readonly Step[] {
  const steps: Step[] = [];
  // The newest call with an id counts, because some models number their calls anew in every reply.
  const tools = new Map<unknown, Open<ToolStep>>();
  const models = new Map<unknown, Open<ModelStep>>();
  for (const { type, payload, meta } of events) {
    const event = (payload ?? {}) as Payload;
    if (type === 'agentfootprint.stream.llm_start') {
      const step: Open<ModelStep> = { kind: 'model', ...(typeof event.model === 'string' && { model: event.model }) };
      steps.push(step);
      models.set(meta?.runtimeStageId, step);
    }
    if (type === 'agentfootprint.stream.llm_end') Object.assign(models.get(meta?.runtimeStageId) ?? {}, tokensOf(event.usage), timeOf(event));
    if (type === 'agentfootprint.stream.tool_start' && typeof event.toolName === 'string') {
      const step: Open<ToolStep> = { kind: 'tool', tool: event.toolName, ...(event.args !== undefined && { input: event.args }), end: 'no result' };
      steps.push(step);
      tools.set(event.toolCallId, step);
    }
    const ended = type === 'agentfootprint.stream.tool_end' ? tools.get(event.toolCallId) : undefined;
    if (ended !== undefined) Object.assign(ended, timeOf(event), { end: didWork(event) ? 'worked' : 'failed' });
  }
  return steps;
}
