import { named } from './names.js';

/** One recorded step. Only the kind and what it carried are compared, never when it happened. */
export interface Step {
  readonly type: string;
  readonly payload?: unknown;
  /** Which agent of a whole flowchart took it. Absent for an agent alone, and for what the flowchart does itself. */
  readonly at?: string;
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
 * there in one run and not in the next is no other way of working. Nor is it one when AgentFootprint drops an old thought.
 */
const comeAndGo = new Set(['stream.token', 'stream.thinking_delta', 'stream.thinking_end', 'agent.thinking_omitted'].map((name) => `agentfootprint.${name}`));

const placed = (name: string, { at }: Step): string => (at === undefined ? name : `${name} in ${named(at)}`);
const plain = ({ type }: Step): string => named(type.replace(/^agentfootprint\./, ''));
/** What kind of step this is and whose, without the name of the program that wrote it. */
export const kind = (step: Step): string => placed(plain(step), step);
/** Do two runs take the same kind of step here, and by the same agent? */
export const isSameKind = (one: Step, other: Step | undefined): boolean => one.type === other?.type && one.at === other.at;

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
      return { ...step, name: placed(typeof about === 'string' ? `${plain(step)} (${named(about)})` : plain(step), step) };
    });
}

/**
 * AgentFootprint's own counts of time, size and money, and its own ids of calls and of the agents inside a whole flowchart. They follow from a change and never cause one,
 * and two runs can agree on a size by chance, so running twice does not always show it as noise. Only its own fields: what
 * a tool returns lies deeper, under `result`, and a `latencyMs` in there is a value like any other. `actual`, `overflowBy` and
 * `projected`, in the steps that report a limit, are not among them and are still compared.
 */
const bookkeeping =
  /^(\w*(Ms|Chars|Tokens)|(cumulative\.)?(tokensInput|tokensOutput|estimatedUsd)|usage\..+|budget\..+|sourceBreakdown\..+\.chars|subagentRunId|(history\[\d+\]\.(toolCalls\[\d+\]\.)?)?(callOccurrenceKey(\[\d+\])?|toolCallId))$/;

/**
 * What a thought leaves behind in other steps:
 * - `thinkingBlocks` is its copy in the conversation, and Gemini's lies in `providerMeta`.
 * - `replay` holds the notes for sending a message once more: ids, fingerprints and the order of its parts. Only the name
 *   of the model in there counts, because an agent that just says "anthropic" has it nowhere else.
 * - `contextChange` says what is new since the last thought, so it is there only after one. What is new has
 *   its own step, except a change of a tool's parameters.
 */
const thought = /^(contextChange|history\[\d+\]\.(thinkingBlocks|replay(?!\.binding\.model$)|toolCalls\[\d+\]\.providerMeta))(?![^.[])/;

/** Fields that say nothing about what a version does. */
export const isBeside = (path: string): boolean => bookkeeping.test(path) || thought.test(path);
