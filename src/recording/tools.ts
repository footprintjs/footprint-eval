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
  readonly args?: unknown;
  readonly result?: unknown;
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

/** One call of a tool that worked, with all that the recording holds of it. */
export interface WorkedCall {
  readonly tool: string;
  /** What the model asked it for. Absent when the recording does not hold it. */
  readonly input?: unknown;
  /** What the model got back, also when AgentFootprint had shortened it. */
  readonly returned?: unknown;
}

/** Every call of a tool that worked, in the order in which they ended. */
export function workedCalls(events: readonly RecordedEvent[]): readonly WorkedCall[] {
  // The newest call with an id counts, because some models number their calls anew in every reply.
  const open = new Map<unknown, Pick<WorkedCall, 'tool' | 'input'>>();
  const calls: WorkedCall[] = [];
  for (const { type, payload } of events) {
    const event = (payload ?? {}) as ToolEvent;
    if (type === 'agentfootprint.stream.tool_start' && typeof event.toolName === 'string') open.set(event.toolCallId, { tool: event.toolName, ...(event.args !== undefined && { input: event.args }) });
    const call = open.get(event.toolCallId);
    if (type === 'agentfootprint.stream.tool_end' && call !== undefined && didWork(event)) calls.push({ ...call, ...(event.result !== undefined && { returned: event.result }) });
  }
  return calls;
}

/** The names of the tools that worked, each once. */
export const toolsThatWorked = (events: readonly RecordedEvent[]): readonly string[] => [...new Set(workedCalls(events).map(({ tool }) => tool))];
