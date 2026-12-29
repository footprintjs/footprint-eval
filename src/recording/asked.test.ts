import { isCompactedSummary, isDropNotice, isSaidByPerson, LIBRARY_AUTHORED_PREFIXES } from 'agentfootprint';
import { expect, it } from 'vitest';

import { isAsked, isGap } from './asked.js';

const user = (content: unknown, more: object = {}) => ({ role: 'user', content, ...more });

it('knows every way in which AgentFootprint begins a message of its own', () => {
  expect(LIBRARY_AUTHORED_PREFIXES.length).toBeGreaterThan(10);
  for (const opening of LIBRARY_AUTHORED_PREFIXES) expect([opening, isAsked(user(`${opening} and more`))]).toEqual([opening, false]);
  for (const message of [user('[dropped history: 4]'), user('[compacted history: x]'), user('[schema check]')]) expect(isGap(message)).toBe(isDropNotice(message as never) || isCompactedSummary(message as never));
});
it.each([[user('How hot is East?')], [user('[urgent] How hot is East?')], [user('')], [user('a', { injectedBy: { flavor: 'memory' } })], [user('a', { ephemeral: true })], [{ role: 'assistant', content: 'a' }]])('says the same as AgentFootprint about %j', (message) =>
  expect(isAsked(message)).toBe(isSaidByPerson(message as never)));
it('takes a picture for a question', () => expect(isAsked(user([{ type: 'image' }]))).toBe(true));
