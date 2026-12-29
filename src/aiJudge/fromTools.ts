import { workedCalls, type RecordedEvent, type WorkedCall } from '../recording/index.js';

/** What the judge is shown of one call of a tool. */
export interface Returned {
  readonly tool: string;
  readonly input?: unknown;
  readonly returned: unknown;
}

/** What the tools returned, or why an answer cannot be compared with it. One of the two. */
export interface Returnings {
  readonly returned?: readonly Returned[];
  readonly whyNot?: string;
}

/**
 * Everything that the tools returned in one run, as the agent's own model saw it. A tool that failed returned nothing that could back an answer.
 * `earlier`: what they returned before in the same conversation. It counts too, because an answer may rest on it.
 */
export function fromTools(events: readonly RecordedEvent[], earlier: readonly WorkedCall[] | 'not known' = []): Returnings {
  if (earlier === 'not known') return { whyNot: 'the file does not hold what the tools returned earlier in this conversation' };
  const calls = [...earlier, ...workedCalls(events)];
  const returned = calls.flatMap(({ tool, input, returned: what }) => (what === undefined || what === null || what === '' ? [] : [{ tool, ...(input !== undefined && { input }), returned: what }]));
  if (returned.length === 0) return { whyNot: 'no tool returned anything, so there is nothing that could back the answer' };
  // What the agent saw is not what the judge would see, so a true answer could look made up.
  if (JSON.stringify(returned).includes('[REDACTED]')) return { whyNot: 'the recording hides a part of what the tools returned' };
  return { returned };
}
