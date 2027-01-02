import { admitCases } from '../expectation/index.js';
import { admitPrices } from '../numbers/index.js';
import { InvalidRunError } from './error.js';
import type { RunSettings } from './types.js';

const known = ['cases', 'versions', 'times', 'atMost', 'savedIn', 'goOn', 'prices', 'limit', 'tell'];
const isCount = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 1;

/** Refuses settings that could not work, before anything is built or spent. It gives back a copy, so nothing can change on the way. */
export function admitSettings<Name extends string>(settings: RunSettings<Name>): RunSettings<Name> & Required<Pick<RunSettings, 'tell'>> {
  const { cases, versions, times, atMost, savedIn, goOn = false, prices, limit, tell = console.log } = settings;
  const unknown = Object.keys(settings).filter((key) => !known.includes(key));
  if (unknown.length > 0) throw new InvalidRunError(`"${unknown.join('", "')}" means nothing here. There is: ${known.join(', ')}`);
  if (typeof versions !== 'object' || versions === null || Object.keys(versions).length === 0) throw new InvalidRunError('versions names each version with a function that builds its agent: { old: () => buildAgent(oldRule), new: () => buildAgent(newRule) }');
  for (const [name, build] of Object.entries(versions)) {
    if (name.trim() === '') throw new InvalidRunError('a version has no name');
    if (typeof build !== 'function') throw new InvalidRunError(`versions: "${name}" is a function that builds a new agent, such as () => buildAgent(rule). One agent for all runs would remember the run before`);
  }
  if (!isCount(times)) throw new InvalidRunError('times is how often every version is asked every question, a whole number from 1 up');
  if (!isCount(atMost)) throw new InvalidRunError('atMost is the most runs that may be made, a whole number from 1 up');
  if (typeof savedIn !== 'string' || savedIn.trim() === '') throw new InvalidRunError('savedIn is the folder for these runs');
  if (typeof goOn !== 'boolean') throw new InvalidRunError('goOn is true or false');
  if (typeof tell !== 'function') throw new InvalidRunError('tell is a function that gets one sentence at a time');
  if (limit !== undefined && (typeof limit !== 'number' || !Number.isFinite(limit) || limit <= 0)) throw new InvalidRunError('limit is the most all runs together may cost, in dollars, and more than 0');
  if (limit !== undefined && prices === undefined) throw new InvalidRunError("limit needs prices, in dollars per million tokens: { 'claude-haiku-5-5': { input: 0.1, output: 0.5 } }");
  return { cases: admitCases(cases), versions: { ...versions }, times, atMost, savedIn, goOn, tell, ...(prices !== undefined && { prices: admitPrices(prices) }), ...(limit !== undefined && { limit }) };
}
