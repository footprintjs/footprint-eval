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

/**
 * Steps that come and go by themselves. A model streams the same text in different pieces each time, and the whole text is
 * in the step that ends the call. Many models also decide anew before each call whether to think, so a thought that is
 * there in one run and not in the next is no other way of working.
 */
const comeAndGo = new Set(['agentfootprint.stream.token', 'agentfootprint.stream.thinking_delta', 'agentfootprint.stream.thinking_end']);

export const kind = ({ type }: Step): string => named(type.replace(/^agentfootprint\./, ''));

/** The place of the model's last call. What comes after it is the answer, or follows from the answer. */
export const lastCallOf = (steps: readonly Step[]): number => steps.map(({ type }) => type).lastIndexOf('agentfootprint.stream.llm_end');

/** The steps worth comparing, each named after its tool or its part of the prompt. A tool's end gives only an id, so its start is asked. */
export function stepsOf(events: readonly Step[]): readonly NamedStep[] {
  const tools = new Map<unknown, unknown>();
  return events
    .filter(({ type }) => !comeAndGo.has(type))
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
const bookkeeping = /^(\w*(Ms|Chars|Tokens)|usage\..+|budget\..+|sourceBreakdown\..+\.chars|(history\[\d+\]\.(toolCalls\[\d+\]\.)?)?(callOccurrenceKey(\[\d+\])?|toolCallId))$/;

/**
 * The copy of a thought in the conversation, and `replay`: AgentFootprint's notes for sending the message once more. The
 * notes count the thoughts and hold ids and fingerprints. The model, the prompt and the words themselves are compared where they stand.
 */
const thought = /^history\[\d+\]\.(thinkingBlocks|replay)(?![^.[])/;

/** Fields that say nothing about what a version does. */
export const isBeside = (path: string): boolean => bookkeeping.test(path) || thought.test(path);
