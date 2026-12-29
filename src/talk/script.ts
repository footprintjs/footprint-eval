import { InvalidTalkError } from './talk.js';
import type { Person } from './types.js';

/** A person who always says the same, one after the other, whatever the agent answers. It costs nothing, and the same agent can be asked the same tomorrow. */
export function script(lines: readonly string[]): Person {
  if (!Array.isArray(lines) || lines.length === 0 || !lines.every((line) => typeof line === 'string' && line.trim() !== '')) throw new InvalidTalkError('a script is a list of what the person says');
  const all = [...lines];
  return { next: ({ length }) => (length < all.length ? { says: all[length]! } : { ends: 'said all' }) };
}
