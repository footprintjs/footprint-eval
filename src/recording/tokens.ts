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

/** AgentFootprint's own connections that count what went through the cache beside the input. */
const countsApart = /^(browser-)?(anthropic|bedrock)(\+retry)*(\||$)/;
/** Google's counts it inside. In a chain such as `gemini|other` the first one is meant. */
const countsInside = /^gemini(\+retry)*(\||$)/;

/** Does the count of the input hold what went through the cache? Nothing when nobody can tell: a connection of your own can count either way, and one of AgentFootprint's can have been given another name. */
function isInside(inputBasis: unknown, provider: unknown): boolean | undefined {
  if (inputBasis === 'total' || inputBasis === 'fresh') return inputBasis === 'total';
  const name = String(provider);
  return countsInside.test(name) || (countsApart.test(name) ? false : undefined);
}

/** Reads what was counted. `isUnclear`: something came out of a cache or went into it, and nobody can tell whether the input holds it. A model that read or wrote nothing was not counted: some providers send 0 when they do not know. */
export function tokensOf(usage: unknown, provider?: unknown): { readonly tokens?: Tokens; readonly isUnclear?: true } {
  const { input, output, cacheRead = 0, cacheWrite = 0, thinking = 0, final, inputBasis } = (usage ?? {}) as Partial<Record<keyof Tokens | 'final' | 'inputBasis', unknown>>;
  if (![input, output, cacheRead, cacheWrite, thinking].every(isCount)) return {};
  // AgentFootprint's rule: the output holds the thinking only when the provider says that these are its final counts.
  const tokens = { input, output, cacheRead, cacheWrite, thinking: final === true ? 0 : thinking } as Tokens;
  if (tokens.input + tokens.cacheRead + tokens.cacheWrite === 0 || tokens.output === 0) return {};
  const cached = tokens.cacheRead + tokens.cacheWrite;
  const inside = cached === 0 ? false : isInside(inputBasis, provider);
  if (inside === undefined) return { isUnclear: true };
  return { tokens: inside ? { ...tokens, input: Math.max(tokens.input - cached, 0) } : tokens };
}
