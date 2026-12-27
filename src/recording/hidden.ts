import type { ToolCall } from './tools.js';
import type { SavedRun } from './types.js';

/** What AgentFootprint writes in place of a question or a name when an agent is built with `redact`. */
const inItsPlace = '[REDACTED]';

/** Were the contents of this run hidden when it was saved? Then every question looks the same, and so does every tool. */
export const isHidden = ({ question }: Pick<SavedRun, 'question'>, calls: readonly ToolCall[]): boolean => question === inItsPlace || calls.some(({ tool }) => tool === inItsPlace);
