import { isAsked, isGap } from './asked.js';
import { bag, isBag, type Bag } from './bag.js';
import type { WorkedCall } from './tools.js';
import { turnOf } from './turn.js';
import type { Earlier, Recording } from './types.js';

/** Every message the agent had when the run ended, one list for every question of the person. Absent when a turn may be missing. */
export function turnsIn(recording: Recording): readonly (readonly Bag[])[] | undefined {
  const turn = turnOf(recording);
  const { history } = bag(bag(recording.snapshot)['sharedState']);
  const messages = Array.isArray(history) ? history.filter(isBag) : [];
  const starts = messages.flatMap((message, at) => (isAsked(message) ? [at] : []));
  if (turn === undefined || turn.is === 'says nothing' || (turn.is === 'may be too low' && turn.wasReminded) || messages.some(isGap)) return undefined;
  // The number is never below the true one. So as many questions as it says are all of them. It counts AgentFootprint's own messages too, and an agent that never shortens anything has all of those as well.
  const counted = turn.mayBeShort ? starts.length : messages.slice(0, (starts.at(-1) ?? -1) + 1).filter(({ role }) => role === 'user').length;
  return counted === turn.number ? starts.map((start, at) => messages.slice(start, starts[at + 1])) : undefined;
}

/** What was asked in one turn, and what the agent said last. Nothing when the question is not plain text. */
export function saidIn([asked, ...rest]: readonly Bag[], mayBeShort = false): Earlier | undefined {
  const question = asked?.['content'];
  if (typeof question !== 'string') return undefined;
  const { content, toolCalls } = bag(rest.filter(({ role }) => role === 'assistant').at(-1));
  // What it said while it still called tools is no answer.
  const answer = typeof content === 'string' && !(Array.isArray(toolCalls) && toolCalls.length > 0) ? content : '';
  return { question, ...((answer !== '' || !mayBeShort) && { answer }) };
}

const worked: readonly unknown[] = [undefined, 'success', 'partial', 'absent'];
/** What the tools returned in the turns before this one, as far as they worked. Absent when the file does not hold all of it. */
export function earlierCalls(recording: Recording): readonly WorkedCall[] | undefined {
  const turns = turnsIn(recording)?.slice(0, -1);
  if (turns === undefined || (turns.length > 0 && turnOf(recording)!.mayBeShort)) return undefined;
  // Without its honesty layers, AgentFootprint does not write down which of them reached the agent.
  if (turns.flat().some(({ toolName, toolResultExecution }) => typeof toolName === 'string' && toolResultExecution === undefined)) return undefined;
  const asked = new Map<unknown, unknown>();
  return turns.flat().flatMap(({ toolCalls, toolCallId, toolName, toolResultExecution, outcome, content }): WorkedCall[] => {
    if (Array.isArray(toolCalls)) for (const { id, args } of toolCalls.map(bag)) asked.set(id, args);
    if (typeof toolName !== 'string' || toolResultExecution !== 'returned' || !worked.includes(outcome)) return [];
    return [{ tool: toolName, ...(asked.get(toolCallId) !== undefined && { input: asked.get(toolCallId) }), returned: content }];
  });
}
