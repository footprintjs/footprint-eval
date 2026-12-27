import type { JudgeColumn, JudgeSettings } from './types.js';

/** The judge was set up wrong, for example without a price or a limit. The message says what is missing. */
export class InvalidJudgeError extends Error {
  override readonly name = 'InvalidJudgeError';
}

const needed: readonly string[] = ['name', 'asks', 'good', 'bad'];
const columnKeys: readonly string[] = [...needed, 'cannotTell', 'seesExpected'];
const settingKeys: readonly string[] = ['provider', 'model', 'price', 'limit', 'savedIn', 'maxTokens'];
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isBag = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null;

function refuseUnknown(given: object, known: readonly string[], what: string): void {
  const unknown = Object.keys(given).filter((key) => !known.includes(key));
  if (unknown.length > 0) throw new InvalidJudgeError(`${what} has "${unknown.join('", "')}", which means nothing here. It can have: ${known.join(', ')}`);
}

/** Refuses a judge without a price or a limit, before anything is spent. It gives back a copy, so the limit cannot change later. */
export function admitSettings(given: JudgeSettings): Required<JudgeSettings> {
  if (!isBag(given)) throw new InvalidJudgeError('an AI judge needs its settings');
  refuseUnknown(given, settingKeys, 'the judge');
  const { provider, model, price, limit, savedIn, maxTokens = 4_000 } = given as JudgeSettings;
  if (!isBag(provider) || typeof provider.complete !== 'function') throw new InvalidJudgeError('provider is a connection to a model, such as anthropic() from agentfootprint/providers');
  if (!isText(model)) throw new InvalidJudgeError('model is the name of the model that judges');
  // `model: 'anthropic'` means "whatever the connection uses". The price and the saved verdicts would not notice when that changes.
  if (model === provider.name) throw new InvalidJudgeError(`model must name the model itself, not only "${model}"`);
  if (!isBag(price)) throw new InvalidJudgeError('price is needed for the limit: { input, output }, in dollars per million tokens');
  refuseUnknown(price, ['input', 'output'], 'price');
  for (const kind of ['input', 'output'] as const) {
    const dollars: unknown = price[kind];
    if (typeof dollars !== 'number' || !Number.isFinite(dollars) || dollars < 0) throw new InvalidJudgeError(`price.${kind} is a number of dollars per million tokens`);
    // Somebody wrote the price of one token. The limit would then let a million times too much through.
    if (dollars > 0 && dollars < 0.001) throw new InvalidJudgeError(`price.${kind} is ${String(dollars)} dollars per million tokens, which is too little to be true. Is it the price of one token?`);
  }
  if (typeof limit !== 'number' || !Number.isFinite(limit) || limit <= 0) throw new InvalidJudgeError('limit is the most this judge may spend, in dollars, and more than 0');
  if (!isText(savedIn)) throw new InvalidJudgeError('savedIn is the folder that keeps the verdicts, so that none is paid for twice');
  if (!Number.isInteger(maxTokens) || maxTokens < 1) throw new InvalidJudgeError('maxTokens is a whole number from 1 up');
  return { provider, model, price: { input: price.input, output: price.output }, limit, savedIn, maxTokens };
}

/** Refuses a column that does not say what is asked, what is good and what is bad. */
export function admitColumn(given: JudgeColumn): JudgeColumn {
  if (!isBag(given)) throw new InvalidJudgeError('a column for the judge has name, asks, good and bad');
  const which = isText(given.name) ? `the column "${given.name}"` : 'a column for the judge';
  refuseUnknown(given, columnKeys, which);
  for (const key of needed) if (!isText((given as Readonly<Record<string, unknown>>)[key])) throw new InvalidJudgeError(`${which} needs "${key}", in words`);
  if (given.cannotTell !== undefined && !isText(given.cannotTell)) throw new InvalidJudgeError(`${which}: cannotTell is a sentence`);
  if (given.seesExpected !== undefined && typeof given.seesExpected !== 'boolean') throw new InvalidJudgeError(`${which}: seesExpected is true or false`);
  return { ...given };
}
