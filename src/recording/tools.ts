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
  readonly argument?: unknown;
  readonly changedArgKeys?: unknown;
  readonly result?: unknown;
  readonly modelResult?: unknown;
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
  /** What the model asked it for. Absent when the call does not hold it, or when it does not say whether the tool ran with that, as after it had waited for a person. */
  readonly input?: unknown;
  /** The names of the parts of the input with which it ran otherwise than the model had asked, because a rule changed, added, removed or hid them. Only the names stand at the call itself. */
  readonly changed?: readonly string[];
  /** AgentFootprint itself filled in one of the changed parts, by the tool's own rule or by asking a person. It told the model so in a note below the result, and that note does not stand at the call. */
  readonly isFilledIn?: true;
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
  // The parts with a rule of the tool itself, for every call that has not ended. They are named before the call starts.
  const ruled = new Map<unknown, Set<unknown>>();
  const calls: WorkedCall[] = [];
  for (const { type, payload } of events) {
    const event = (payload ?? {}) as ToolEvent;
    // The end of a call that waited for a person does not say whether a rule had changed its input before.
    if (type === 'agentfootprint.pause.resume') for (const waiting of open.values()) waiting.args = undefined;
    if (type === 'agentfootprint.stream.tool_start' && typeof event.toolName === 'string') open.set(event.toolCallId, { tool: event.toolName, args: event.args });
    if (type === 'agentfootprint.findings.argument') ruled.set(event.toolCallId, new Set(ruled.get(event.toolCallId)).add(event.argument));
    if (type !== 'agentfootprint.stream.tool_end') continue;
    const [call, parts] = [open.get(event.toolCallId), ruled.get(event.toolCallId)];
    ruled.delete(event.toolCallId);
    if (call === undefined || !didWork(event)) continue;
    // AgentFootprint writes modelResult only when the model read something else than the tool gave back.
    const returned = event.modelResult === undefined ? event.result : event.modelResult;
    const asked = askedFor(call.args, event);
    calls.push({ tool: call.tool, ...asked, ...(asked.changed?.some((name) => parts?.has(name)) && { isFilledIn: true }), ...(returned !== undefined && { returned }) });
  }
  return calls;
}

/** The names of the tools that worked, each once. */
export const toolsThatWorked = (events: readonly RecordedEvent[]): readonly string[] => [...new Set(workedCalls(events).map(({ tool }) => tool))];
