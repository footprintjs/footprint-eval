import { named } from './names.js';

/** One recorded step. Only the kind and what it carried are compared, never when it happened. */
export interface Step {
  readonly type: string;
  readonly payload?: unknown;
}

/** A step with a name a person can recognise: `stream.tool_end (read_site)`. */
export interface NamedStep extends Step {
  readonly name: string;
}

interface Known {
  readonly toolCallId?: unknown;
  readonly toolName?: unknown;
  readonly slot?: unknown;
}

/** A model streams the same text in different pieces each time. The whole text is in the step that ends the call. */
const pieces = new Set(['agentfootprint.stream.token', 'agentfootprint.stream.thinking_delta']);

export const kind = ({ type }: Step): string => named(type.replace(/^agentfootprint\./, ''));

/** The place of the model's last call. What comes after it is the answer, or follows from the answer. */
export const lastCallOf = (steps: readonly Step[]): number => steps.map(({ type }) => type).lastIndexOf('agentfootprint.stream.llm_end');

/** The steps worth comparing, each named after its tool or its part of the prompt. A tool's end gives only an id, so its start is asked. */
export function stepsOf(events: readonly Step[]): readonly NamedStep[] {
  const tools = new Map<unknown, unknown>();
  return events
    .filter(({ type }) => !pieces.has(type))
    .map((step) => {
      const { toolCallId, toolName, slot } = (step.payload ?? {}) as Known;
      if (toolName !== undefined) tools.set(toolCallId, toolName);
      const about = toolName ?? (toolCallId === undefined ? undefined : tools.get(toolCallId)) ?? slot;
      return { ...step, name: typeof about === 'string' ? `${kind(step)} (${named(about)})` : kind(step) };
    });
}

/**
 * AgentFootprint's own counts of time and size, and its own call ids. They follow from a change and never cause one, and
 * two runs can agree on a size by chance, so running twice does not always show it as noise. Only its own fields: what a
 * tool returns lies deeper, under `result`, and a `latencyMs` in there is a value like any other.
 */
export const isBookkeeping = (path: string): boolean =>
  /^(\w*(Ms|Chars|Tokens)|usage\..+|budget\..+|sourceBreakdown\..+\.chars|(history\[\d+\]\.(toolCalls\[\d+\]\.)?)?(callOccurrenceKey(\[\d+\])?|toolCallId))$/.test(path);
