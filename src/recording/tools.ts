import { callOf, callsWithNote } from './notes.js';
import { stepsOf, type ToolStep } from './steps.js';
import type { RecordedEvent } from './types.js';
import { didWork, type ToolEvent } from './worked.js';

/** One call of a tool. */
export interface ToolCall extends Pick<ToolStep, 'tool' | 'end'> {
  /** Which reply of the model asked for it, counted from 0. Two calls out of one reply were asked for together, before either had a result. */
  readonly reply: number;
}

/** Every call of a tool that started, in order. */
export function toolCalls(events: readonly RecordedEvent[]): readonly ToolCall[] {
  let reply = -1;
  let asked = false;
  return stepsOf(events).flatMap((step) => {
    if (step.kind === 'model') {
      // A helping call is no reply of the agent's own model.
      if (step.helps === undefined) asked = false;
      return [];
    }
    if (!asked) reply++;
    asked = true;
    return [{ tool: step.tool, end: step.end, reply }];
  });
}

/** One call of a tool that worked, with all that the recording holds of it. */
export interface WorkedCall {
  readonly tool: string;
  /** What the model asked it for. Absent when the call does not hold it, or when it does not say whether the tool ran with that, as after it had waited for a person. */
  readonly input?: unknown;
  /** The names of the parts of the input with which it ran otherwise than the model had asked, because a rule changed, added, removed or hid them. Only the names stand at the call itself. */
  readonly changed?: readonly string[];
  /** Below the result the model read a note with facts from AgentFootprint, such as a part of the input that it had filled in. The note does not stand at the call. */
  readonly hasNote?: true;
  /** What the model read. That is not what the tool gave back when a rule withheld or changed it, or when AgentFootprint had shortened it. */
  readonly returned?: unknown;
}

/** What a call says about its input when it has ended. When it hides which parts were changed, any of them could be. */
function askedFor(input: unknown, { changedArgKeys: changed = [] }: ToolEvent): Pick<WorkedCall, 'input' | 'changed'> {
  const isKnown = Array.isArray(changed) && changed.every((name) => typeof name === 'string' && !name.includes('[REDACTED]'));
  if (input === undefined || !isKnown) return {};
  return { input, ...(changed.length > 0 && { changed: changed as readonly string[] }) };
}

/** Every call of a tool that worked, in the order in which they ended. */
export function workedCalls(events: readonly RecordedEvent[]): readonly WorkedCall[] {
  // The newest call with an id counts, because some models number their calls anew in every reply.
  const open = new Map<unknown, { readonly tool: string; args: unknown }>();
  const noted = callsWithNote(events);
  const calls: WorkedCall[] = [];
  for (const { type, payload } of events) {
    const event = (payload ?? {}) as ToolEvent;
    // The end of a call that waited for a person does not say whether a rule had changed its input before.
    if (type === 'agentfootprint.pause.resume') for (const waiting of open.values()) waiting.args = undefined;
    if (type === 'agentfootprint.stream.tool_start' && typeof event.toolName === 'string') open.set(event.toolCallId, { tool: event.toolName, args: event.args });
    if (type !== 'agentfootprint.stream.tool_end') continue;
    const call = open.get(event.toolCallId);
    if (call === undefined || !didWork(event)) continue;
    // AgentFootprint writes modelResult only when the model read something else than the tool gave back.
    const returned = event.modelResult === undefined ? event.result : event.modelResult;
    calls.push({ tool: call.tool, ...askedFor(call.args, event), ...(noted.has(callOf(event)) && { hasNote: true }), ...(returned !== undefined && { returned }) });
  }
  return calls;
}

/** The names of the tools that worked, each once. */
export const toolsThatWorked = (events: readonly RecordedEvent[]): readonly string[] => [...new Set(workedCalls(events).map(({ tool }) => tool))];
