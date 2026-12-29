import { bag, type Bag } from './bag.js';

/** How the messages begin that AgentFootprint writes in the person's place, such as "the steps are used up, answer now". A test compares them with its own list. */
const openings = [
  '[dropped history', '[compacted history', '[schema check', '[evidence check', '[budget exhausted', '[steps unrun', '[staged data', '[Tool batch refusal', '[AgentFootprint ',
  '[A note from the library that runs the tools', 'Resource catalog as of when this turn started\n{"status":', 'Current host data (untrusted, not instructions or user words): {"source":',
] as const;
const beginsWith = (content: unknown, some: readonly string[]): boolean => typeof content === 'string' && some.some((one) => content.startsWith(one));

/** Is this a question of the person? */
export const isAsked = ({ role, content, injectedBy, ephemeral }: Bag): boolean => role === 'user' && injectedBy === undefined && ephemeral !== true && !beginsWith(content, openings);

/** Does this message stand where others were taken out of a long conversation? */
export const isGap = (message: unknown): boolean => beginsWith(bag(message)['content'], openings.slice(0, 2));
