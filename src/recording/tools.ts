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
