/** What the provider counted for one model call. `input` is what it read anew, `cacheRead` and `cacheWrite` what went through its cache. */
export interface Tokens {
  readonly input: number;
  readonly output: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
  /** Reported apart by some providers. Whether `output` holds it already differs between them. */
  readonly thinking: number;
}

/** A whole number of something, or a time: never below 0. */
export const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** Reads what was counted. A model that read or wrote nothing was not counted: some providers send 0 when they do not know. */
export function tokensOf(usage: unknown, provider?: unknown): { readonly tokens?: Tokens } {
  const { input, output, cacheRead = 0, cacheWrite = 0, thinking = 0 } = (usage ?? {}) as Partial<Record<keyof Tokens, unknown>>;
  if (![input, output, cacheRead, cacheWrite, thinking].every(isCount)) return {};
  const tokens = { input, output, cacheRead, cacheWrite, thinking } as Tokens;
  if (tokens.input + tokens.cacheRead + tokens.cacheWrite === 0 || tokens.output === 0) return {};
  // Google's count of the input holds what came out of the cache already, and AgentFootprint passes it on as it is. Every other provider that names its cache counts it apart. In a chain such as `gemini|other` the first one is meant.
  const isInside = typeof provider === 'string' && /^gemini(\+retry)*(\||$)/.test(provider);
  return { tokens: isInside ? { ...tokens, input: Math.max(tokens.input - tokens.cacheRead, 0) } : tokens };
}
