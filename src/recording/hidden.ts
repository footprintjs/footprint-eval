import type { ToolCall } from './tools.js';
import type { Recording, SavedRun } from './types.js';

/** What AgentFootprint adds to a recording that was saved under `redact`, and what it writes in place of a text. */
const [sign, inItsPlace] = ['agentfootprint.redaction', '[REDACTED]'];

function isSigned({ snapshot }: Recording): boolean {
  const { recorders } = (snapshot ?? {}) as { readonly recorders?: unknown };
  return Array.isArray(recorders) && recorders.some((one: { readonly id?: unknown } | null) => one?.id === sign);
}

/** Was a part of the question hidden when the run was saved? */
export const hidesQuestion = ({ question }: Pick<SavedRun, 'question'>): boolean => question.includes(inItsPlace);

/** Were the contents of this run hidden when it was saved? Then different questions can look the same, and tools can be missing. */
export const isHidden = ({ question, recording }: Pick<SavedRun, 'question' | 'recording'>, calls: readonly ToolCall[]): boolean =>
  isSigned(recording) || question === inItsPlace || calls.some(({ tool }) => tool === inItsPlace);
