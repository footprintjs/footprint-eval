import type { WorkedCall } from './tools.js';
import type { Earlier, Recording } from './types.js';

type Bag = Readonly<Record<string, unknown>>;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);
/** The same thing when it has parts, and otherwise something without any. */
export const bag = (value: unknown): Bag => (isBag(value) ? value : {});
const isQuestion = ({ role }: Bag): boolean => role === 'user';

/** Every message the agent had when the run ended, one list for every question. Absent when the file does not hold them all, because of a memory or because a long conversation was shortened. */
export function turnsIn({ snapshot }: Pick<Recording, 'snapshot'>): readonly (readonly Bag[])[] | undefined {
  const { history, turnNumber } = bag(bag(snapshot)['sharedState']);
  const messages = Array.isArray(history) ? history.filter(isBag) : [];
  const starts = messages.flatMap((message, at) => (isQuestion(message) ? [at] : []));
  return starts.length === turnNumber ? starts.map((start, at) => messages.slice(start, starts[at + 1])) : undefined;
}

/** What was asked in one turn, and what the agent said last. Nothing when the question is not plain text. */
export function saidIn([asked, ...rest]: readonly Bag[]): Earlier | undefined {
  const question = asked?.['content'];
  if (typeof question !== 'string') return undefined;
  const { content: answer, toolCalls } = bag(rest.filter(({ role }) => role === 'assistant').at(-1));
  // What it said while it still called tools is no answer.
  const isAnswer = typeof answer === 'string' && answer !== '' && !(Array.isArray(toolCalls) && toolCalls.length > 0);
  return { question, ...(isAnswer && { answer }) };
}

const worked: readonly unknown[] = [undefined, 'success', 'partial', 'absent'];
/** What the tools returned in the turns before this one, as far as they worked. Absent when the file does not hold it. */
export function earlierCalls(recording: Pick<Recording, 'snapshot'>): readonly WorkedCall[] | undefined {
  const messages = turnsIn(recording)?.slice(0, -1).flat();
  if (messages === undefined) return undefined;
  const asked = new Map<unknown, unknown>();
  return messages.flatMap(({ toolCalls, toolCallId, toolName, toolResultExecution, outcome, content }): WorkedCall[] => {
    if (Array.isArray(toolCalls)) for (const { id, args } of toolCalls.map(bag)) asked.set(id, args);
    if (typeof toolName !== 'string' || toolResultExecution !== 'returned' || !worked.includes(outcome)) return [];
    return [{ tool: toolName, ...(asked.get(toolCallId) !== undefined && { input: asked.get(toolCallId) }), returned: content }];
  });
}
