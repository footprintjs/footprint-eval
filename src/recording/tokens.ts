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

/** Does the count of the input hold what went through the cache? Nothing when nobody can tell: a connection to Google can have any other name, and then only its model gives it away. */
function isInside(inputBasis: unknown, provider: string, model: string): boolean | undefined {
  if (inputBasis === 'total' || inputBasis === 'fresh') return inputBasis === 'total';
  if (countsInside.test(provider) || countsApart.test(provider)) return countsInside.test(provider);
  return model === '' || /gemini/i.test(model) ? undefined : false;
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Reads what was counted. A model that read or wrote nothing was not counted: some providers send 0 when they do not know. */
export function tokensOf(usage: unknown, { provider, model }: { readonly provider?: unknown; readonly model?: unknown } = {}): { readonly tokens?: Tokens } {
  const { input, output, cacheRead = 0, cacheWrite = 0, thinking = 0, final, inputBasis } = (usage ?? {}) as Partial<Record<keyof Tokens | 'final' | 'inputBasis', unknown>>;
  if (![input, output, cacheRead, cacheWrite, thinking].every(isCount)) return {};
  // AgentFootprint's rule: the output holds the thinking only when the provider says that these are its final counts.
  const tokens = { input, output, cacheRead, cacheWrite, thinking: final === true ? 0 : thinking } as Tokens;
  if (tokens.input + tokens.cacheRead + tokens.cacheWrite === 0 || tokens.output === 0) return {};
  const cached = tokens.cacheRead + tokens.cacheWrite;
  const inside = cached === 0 ? false : isInside(inputBasis, textOf(provider), textOf(model));
  if (inside === undefined) return {};
  return { tokens: inside ? { ...tokens, input: Math.max(tokens.input - cached, 0) } : tokens };
}
