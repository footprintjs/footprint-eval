import type { RecordedEvent } from './types.js';

interface OfOneCall {
  readonly toolCallId?: unknown;
  readonly callOccurrenceKey?: unknown;
}
interface Message extends OfOneCall {
  readonly content?: unknown;
  /** How much of the content the tool itself said. AgentFootprint writes it only when a note with facts of its own can follow. */
  readonly toolChars?: unknown;
}

/** Which call of a tool this is about. The id alone does not say it, because some models use an id again. */
export const callOf = ({ toolCallId, callOccurrenceKey }: OfOneCall): string => JSON.stringify([toolCallId, callOccurrenceKey]);

/** The calls below whose result the model read a note with facts from AgentFootprint, such as a part of the input that it had filled in. Notes that only say how to go on do not count. */
export function callsWithNote(events: readonly RecordedEvent[]): ReadonlySet<string> {
  const noted = new Set<string>();
  for (const { type, payload } of events) {
    // The messages of the whole run so far stand here, and not at the call.
    const { history } = (payload ?? {}) as { readonly history?: unknown };
    if (type !== 'agentfootprint.agent.iteration_end' || !Array.isArray(history)) continue;
    for (const { content, toolChars, ...one } of history.map((message: Message | null) => message ?? {}))
      if (toolChars !== undefined && !(typeof content === 'string' && content.length === toolChars)) noted.add(callOf(one));
  }
  return noted;
}
