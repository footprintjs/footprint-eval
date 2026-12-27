import type { LLMResponse } from 'agentfootprint/providers';

import type { Opinion, Verdict } from '../strategy/index.js';

const verdicts: readonly Verdict[] = ['good', 'bad', 'cannot tell'];
/** Endings after which the words are not a finished verdict, even when they look like one. */
const unfinished: Readonly<Record<string, string>> = {
  max_tokens: 'the judge was cut off before its verdict. Give it more maxTokens',
  length: 'the judge was cut off before its verdict. Give it more maxTokens',
  refusal: 'the model refused to judge this answer',
  content_filter: 'the provider stopped the judge',
  schema_enforcement_failed: 'the provider could not hold the judge to the form of a verdict',
};

/** An opinion, if these words are one: from the judge, or from a saved file. */
export function opinionIn(value: unknown): Opinion | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { verdict, why } = value as Partial<Record<keyof Opinion, unknown>>;
  const said = verdicts.find((one) => one === verdict);
  return said !== undefined && typeof why === 'string' && why.trim() !== '' ? { verdict: said, why: why.trim() } : undefined;
}

/** Reads the reply strictly. Anything but a finished verdict is an error, so it can never pass for praise. */
export function readReply({ content, stopReason }: Pick<LLMResponse, 'content' | 'stopReason'>): Opinion {
  const why = Object.hasOwn(unfinished, stopReason) ? unfinished[stopReason] : undefined;
  if (why !== undefined) throw new Error(why);
  // Some models wrap JSON in a code fence, also when told not to.
  const inside = /^\s*```(?:json)?\s*\n([\s\S]*?)\n\s*```\s*$/.exec(content)?.[1] ?? content;
  const opinion = opinionIn(parsed(inside));
  if (opinion === undefined) throw new Error('the judge did not reply with a verdict');
  return opinion;
}

export function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
