import { workedCalls, type RecordedEvent, type WorkedCall } from '../recording/index.js';

/** What the judge is shown of one call of a tool. */
export interface Returned {
  readonly tool: string;
  readonly input?: unknown;
  /** Null when the tool worked and gave back nothing. */
  readonly returned: unknown;
}

/** What the tools returned, or why an answer cannot be compared with it. One of the two. */
export interface Returnings {
  readonly returned?: readonly Returned[];
  readonly whyNot?: string;
}

const isNothing = (what: unknown): boolean => what === null || what === '';
const asks = (input: unknown, name: string): boolean => typeof input !== 'object' || input === null || Object.hasOwn(input, name);

/**
 * Everything that the tools returned in one run, as the agent's own model read it, and never what a rule withheld from it. A tool that failed returned nothing that could back an answer.
 * `earlier`: what they returned before in the same conversation. It counts too, because an answer may rest on it.
 */
export function fromTools(events: readonly RecordedEvent[], earlier: readonly WorkedCall[] | 'not known' = []): Returnings {
  if (earlier === 'not known') return { whyNot: 'the file does not hold what the tools returned earlier in this conversation' };
  const calls = [...earlier, ...workedCalls(events)];
  const returned = calls.map(({ tool, input, returned: what = null }): Returned => ({ tool, ...(input !== undefined && { input }), returned: what }));
  if (returned.every((one) => isNothing(one.returned))) return { whyNot: 'nothing was found that the agent got from a tool that worked, so there is nothing that could back the answer' };
  // What the agent saw is not what the judge would see, so a true answer could look made up.
  if (JSON.stringify(returned).includes('[REDACTED]')) return { whyNot: 'the recording hides a part of what the tools returned or were asked for' };
  // The agent never saw what a rule of its own added, so that is left out. But when a part it had asked for became another one, the result belongs to another question than the judge would think.
  const other = calls.find(({ input, changed = [] }) => input === undefined || changed.some((name) => asks(input, name)));
  if (other !== undefined) return { whyNot: `footprint-eval does not know with which input ${other.tool} ran` };
  // An answer that names something out of such a note would look made up.
  const noted = calls.find(({ hasNote }) => hasNote);
  if (noted !== undefined) return { whyNot: `AgentFootprint told the agent more about the result of ${noted.tool} than the judge would see` };
  return { returned };
}
