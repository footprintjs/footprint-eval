/** One recorded step. Only the kind and what it carried are compared, never when it happened. */
export interface Step {
  readonly type: string;
  readonly payload?: unknown;
}

/** A model streams the same text in different pieces each time. The whole text is in the step that ends the call. */
const pieces = new Set(['agentfootprint.stream.token', 'agentfootprint.stream.thinking_delta']);

export const stepsOf = (events: readonly Step[]): readonly Step[] => events.filter(({ type }) => !pieces.has(type));

/**
 * AgentFootprint's own counts of time and size. They follow from a change and never cause one, and two runs can agree on
 * them by chance, so running twice does not always show them as noise. Only its own fields: what a tool returns lies
 * deeper, under `result`, and a `latencyMs` in there is a value like any other.
 */
export const isMeasure = (path: string): boolean => /^(\w*(Ms|Chars|Tokens)|usage\..+|budget\..+|sourceBreakdown\..+\.chars)$/.test(path);
