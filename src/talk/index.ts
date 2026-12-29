/**
 * Somebody talks to your agent, turn by turn, and every turn is saved as a run. It has a door of its own, `footprint-eval/talk`, because it runs your agent, and a pretended user calls a model too.
 *
 * It judges nothing. What comes out are recordings like all others, in which every question knows what was asked before it. A talk always ends: after `atMost` turns at the latest.
 */
export { pretendedUser, type PretendedUser, type PretendedUserSettings } from './pretendedUser.js';
export { script } from './script.js';
export { InvalidTalkError, talk } from './talk.js';
export type { Ending, Next, Person, Talk, TalkingAgent } from './types.js';
export type { Role } from './words.js';
