/** What the provider counted for one model call, nothing twice. `input` is what it read anew, `cacheRead` and `cacheWrite` what went through its cache. */
export interface Tokens {
  readonly input: number;
  readonly output: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
  /** What it thought beside the output. 0 when the output holds it already. */
  readonly thinking: number;
}

/** A whole number of something, or a time: never below 0. */
export const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** Reads what was counted. A model that read or wrote nothing was not counted: some providers send 0 when they do not know. */
export function tokensOf(usage: unknown, provider?: unknown): { readonly tokens?: Tokens } {
  const { input, output, cacheRead = 0, cacheWrite = 0, thinking = 0, final, inputBasis } = (usage ?? {}) as Partial<Record<keyof Tokens | 'final' | 'inputBasis', unknown>>;
  if (![input, output, cacheRead, cacheWrite, thinking].every(isCount)) return {};
  // AgentFootprint's rule: the output holds the thinking only when the provider says that these are its final counts.
  const tokens = { input, output, cacheRead, cacheWrite, thinking: final === true ? 0 : thinking } as Tokens;
  if (tokens.input + tokens.cacheRead + tokens.cacheWrite === 0 || tokens.output === 0) return {};
  // Does the count of the input hold what went through the cache? A provider can say so. Google's does, and AgentFootprint passes it on as it is. Every other provider that names its cache counts it apart. In a chain such as `gemini|other` the first one is meant.
  const isInside = inputBasis === 'total' || (inputBasis !== 'fresh' && typeof provider === 'string' && /^gemini(\+retry)*(\||$)/.test(provider));
  return { tokens: isInside ? { ...tokens, input: Math.max(tokens.input - tokens.cacheRead - tokens.cacheWrite, 0) } : tokens };
}
