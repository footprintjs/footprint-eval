import type { ModelStep, Tokens } from '../recording/index.js';

/**
 * What one model costs, in dollars per million tokens. Look it up at your provider, because it changes.
 * A kind of token that has no price here makes the cost of a run "not known" as soon as the run used it.
 */
export interface Price {
  readonly input: number;
  readonly output: number;
  /** For input that came out of the provider's cache. Usually much cheaper. */
  readonly cacheRead?: number;
  /** For input that was written into the cache. Usually a little dearer. */
  readonly cacheWrite?: number;
  /** For thinking that the provider reports beside the output. Give 0 when you know that the output holds it already. */
  readonly thinking?: number;
}

/** A price for every model your agent calls, by the name that stands in the recording. */
export type Prices = Readonly<Record<string, Price>>;

const kinds: Readonly<Record<keyof Tokens, string>> = { input: 'input', output: 'output', cacheRead: 'input out of the cache (cacheRead)', cacheWrite: 'input written into the cache (cacheWrite)', thinking: 'thinking' };
const isKind = (name: string): name is keyof Tokens => Object.hasOwn(kinds, name);

/** Takes the prices as they are now, and refuses what cannot be one. */
export function admitPrices(prices: unknown): Prices {
  if (typeof prices !== 'object' || prices === null || Array.isArray(prices)) throw new TypeError(`price must name your models, for example { 'claude-haiku-5-5': { input: 0.1, output: 0.5 } }`);
  return Object.fromEntries(Object.entries(prices as Record<string, unknown>).map(([model, given]) => {
    if (typeof given !== 'object' || given === null) throw new TypeError(`the price of "${model}" must be { input, output }, in dollars per million tokens`);
    const price = Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined));
    for (const kind of ['input', 'output']) if (!Object.hasOwn(price, kind)) throw new TypeError(`the price of "${model}" has no ${kind}`);
    for (const [kind, value] of Object.entries(price)) {
      if (!isKind(kind)) throw new TypeError(`the price of "${model}" has a "${kind}", and only ${Object.keys(kinds).join(', ')} are known`);
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new TypeError(`the price of "${model}" for ${kind} must be a number, 0 or more`);
    }
    return [model, price as unknown as Price];
  }));
}

/** Why the tokens of a call are not known. */
export const uncounted = ({ isUnclear }: ModelStep): string =>
  isUnclear ? 'something went through a cache, and nobody can tell whether the input holds it too (your provider can say so with `inputBasis`)' : 'a model call has no token counts';

/** What one model call cost, or why nobody can know. Never a guess, and never 0 for something unknown. */
export function costOf(step: ModelStep, prices: Prices): { readonly dollars: number } | { readonly why: string } {
  const { model, tokens, helps } = step;
  if (tokens === undefined) return { why: uncounted(step) };
  if (model === undefined) return { why: 'a model call does not say which model it was' };
  if (!Object.hasOwn(prices, model)) return { why: `there is no price for ${model}` };
  const price = prices[model]!;
  // AgentFootprint does not keep what was thought for a summary, and this price says that it costs something.
  if (helps === 'memory' && price.thinking !== undefined && price.thinking > 0) return { why: `how much ${model} thought for a summary is not recorded` };
  const used = (Object.keys(kinds) as (keyof Tokens)[]).filter((kind) => tokens[kind] > 0);
  const missing = used.find((kind) => price[kind] === undefined);
  if (missing !== undefined) return { why: `the price of ${model} has none for ${kinds[missing]}` };
  return { dollars: used.reduce((sum, kind) => sum + tokens[kind] * price[kind]!, 0) / 1_000_000 };
}
