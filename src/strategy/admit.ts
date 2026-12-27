import type { Strategy } from './types.js';

export class InvalidStrategyError extends Error {
  override readonly name = 'InvalidStrategyError';
}

/** The columns every evaluation has. */
export const builtIn: readonly string[] = ['correctness', 'honesty'];
const known: readonly string[] = ['name', 'judge', 'sameEveryTime'];

/** Refuses strategies that could not fill a column of their own. It runs before any of them is asked, so a slip costs nothing. */
export function admitStrategies(strategies: readonly Strategy[], atOnce: number): void {
  if (!Number.isInteger(atOnce) || atOnce < 1) throw new InvalidStrategyError('atOnce is a whole number from 1 up');
  if (!Array.isArray(strategies)) throw new InvalidStrategyError('strategies must be a list');
  const seen = new Set(builtIn);
  for (const [at, one] of strategies.entries()) {
    admit(one, `strategy ${String(at + 1)}`);
    const column = one.name.trim().toLowerCase();
    if (seen.has(column)) throw new InvalidStrategyError(`there is already a column called "${one.name}"`);
    seen.add(column);
  }
}

function admit(one: Strategy, which: string): void {
  if (typeof one !== 'object' || one === null) throw new InvalidStrategyError(`${which} is not a strategy`);
  const { name, judge, sameEveryTime } = one;
  if (typeof name !== 'string' || name.trim() === '') throw new InvalidStrategyError(`${which} needs a name, which becomes its column`);
  if (typeof judge !== 'function') throw new InvalidStrategyError(`strategy "${name}" has no judge, the function that gives the verdict`);
  if (sameEveryTime !== undefined && typeof sameEveryTime !== 'boolean') throw new InvalidStrategyError(`strategy "${name}": sameEveryTime is true or false`);
  // Only for plain objects: a strategy may also be an object of your own class, with fields that are its own business.
  const isPlain = [Object.prototype, null].includes(Object.getPrototypeOf(one) as object | null);
  const unknown = isPlain ? Object.keys(one).filter((key) => !known.includes(key)) : [];
  if (unknown.length > 0) throw new InvalidStrategyError(`strategy "${name}" has "${unknown.join('", "')}", which means nothing here. It can have: ${known.join(', ')}`);
}
