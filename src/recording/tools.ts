import type { RecordedEvent } from './types.js';

/** Outcomes a tool may report about itself that still count as "it worked". An unknown word does not. */
const worked: readonly unknown[] = [undefined, 'success', 'partial', 'absent'];

interface ToolEvent {
  readonly toolCallId?: unknown;
  readonly toolName?: unknown;
  readonly error?: unknown;
  readonly status?: unknown;
  readonly entered?: unknown;
  readonly notExecuted?: unknown;
  readonly notDispatched?: unknown;
}

/** A tool that was refused, never started, threw, or reported a failure did not work, whatever text it left behind. */
const didWork = ({ error, status, entered, notExecuted, notDispatched }: ToolEvent): boolean =>
  error !== true && entered !== false && notExecuted !== true && notDispatched === undefined && worked.includes(status);

/** One call of a tool. */
export interface ToolCall {
  readonly tool: string;
  /** `no result`: it started and never ended, for example because it waits for a person, or because the run crashed before. */
  readonly end: 'worked' | 'failed' | 'no result';
  /** Which reply of the model asked for it, counted from 0. Two calls out of one reply were asked for together, before either had a result. */
  readonly reply: number;
}

/** Every call of a tool that started, in order. */
export function toolCalls(events: readonly RecordedEvent[]): readonly ToolCall[] {
  const calls: { tool: string; end: ToolCall['end']; reply: number }[] = [];
  // The newest call with an id counts, because some models number their calls anew in every reply.
  const newest = new Map<unknown, (typeof calls)[number]>();
  let reply = -1;
  let asked = false;
  for (const { type, payload } of events) {
    const event = (payload ?? {}) as ToolEvent;
    if (type === 'agentfootprint.stream.llm_start') asked = false;
    if (type === 'agentfootprint.stream.tool_start' && typeof event.toolName === 'string') {
      if (!asked) reply++;
      asked = true;
      const call: (typeof calls)[number] = { tool: event.toolName, end: 'no result', reply };
      calls.push(call);
      newest.set(event.toolCallId, call);
    }
    const ended = type === 'agentfootprint.stream.tool_end' ? newest.get(event.toolCallId) : undefined;
    if (ended !== undefined) ended.end = didWork(event) ? 'worked' : 'failed';
  }
  return calls;
}

/** The names of the tools that worked, each once. */
export function toolsThatWorked(events: readonly RecordedEvent[]): readonly string[] {
  const nameOf = new Map<unknown, string>();
  const names = new Set<string>();
  for (const { type, payload } of events) {
    const event = (payload ?? {}) as ToolEvent;
    if (type === 'agentfootprint.stream.tool_start' && typeof event.toolName === 'string') nameOf.set(event.toolCallId, event.toolName);
    const name = nameOf.get(event.toolCallId);
    if (type === 'agentfootprint.stream.tool_end' && name !== undefined && didWork(event)) names.add(name);
  }
  return [...names];
}
