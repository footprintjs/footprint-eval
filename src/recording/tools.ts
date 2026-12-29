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
