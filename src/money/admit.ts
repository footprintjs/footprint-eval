import type { LLMProvider } from 'agentfootprint/providers';

import type { Price } from './types.js';

/** Which model is called, and what it may cost. */
export interface Payment {
  readonly provider: LLMProvider;
  readonly model: string;
  readonly price: Price;
  readonly limit: number;
  readonly maxTokens?: number;
}
/** How to call whoever spends the money, for the messages. */
export interface Payer {
  /** `this judge` */
  readonly name: string;
  /** `judges` */
  readonly does: string;
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isBag = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null;

/** Refuses a model without a price or a limit, before anything is spent. Who asks brings the kind of error. It gives back a copy, so the limit cannot change later. */
export function admitPayer({ provider, model, price, limit, maxTokens = 4_000 }: Payment, { name, does }: Payer, Refusal: new (why: string) => Error): Required<Payment> {
  if (!isBag(provider) || typeof provider.complete !== 'function') throw new Refusal('provider is a connection to a model, such as anthropic() from agentfootprint/providers');
  if (!isText(model)) throw new Refusal(`model is the name of the model that ${does}`);
  // `model: 'anthropic'` means "whatever the connection uses". The price and what is saved would not notice when that changes.
  if (model === provider.name) throw new Refusal(`model must name the model itself, not only "${model}"`);
  if (!isBag(price)) throw new Refusal('price is needed for the limit: { input, output }, in dollars per million tokens');
  const unknown = Object.keys(price).filter((key) => key !== 'input' && key !== 'output');
  if (unknown.length > 0) throw new Refusal(`price has "${unknown.join('", "')}", which means nothing here. It can have: input, output`);
  for (const kind of ['input', 'output'] as const) {
    const dollars: unknown = price[kind];
    if (typeof dollars !== 'number' || !Number.isFinite(dollars) || dollars < 0) throw new Refusal(`price.${kind} is a number of dollars per million tokens`);
    // Somebody wrote the price of one token. The limit would then let a million times too much through.
    if (dollars > 0 && dollars < 0.001) throw new Refusal(`price.${kind} is ${String(dollars)} dollars per million tokens, which is too little to be true. Is it the price of one token?`);
  }
  if (typeof limit !== 'number' || !Number.isFinite(limit) || limit <= 0) throw new Refusal(`limit is the most ${name} may spend, in dollars, and more than 0`);
  if (!Number.isInteger(maxTokens) || maxTokens < 1) throw new Refusal('maxTokens is a whole number from 1 up');
  return { provider, model, price: { input: price.input, output: price.output }, limit, maxTokens };
}
