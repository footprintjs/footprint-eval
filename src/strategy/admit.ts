import { boundTo } from './telling.js';
import type { NumberKind, Strategy } from './types.js';

/** A strategy cannot be used. The message says which one and why. */
export class InvalidStrategyError extends Error {
  override readonly name = 'InvalidStrategyError';
}

/** The columns every evaluation has. */
export const builtIn: readonly string[] = ['correctness', 'honesty'];
const known: readonly string[] = ['name', 'judge', 'sameEveryTime', 'number'];

/**
 * Refuses strategies that could not fill a column of their own. It runs before any of them is asked, so a slip costs nothing.
 * It gives back a copy. Your list may change while the strategies are asked, and a verdict must not end up under another name.
 */
export function admitStrategies(strategies: readonly Strategy[], atOnce: number): readonly Strategy[] {
  if (!Number.isInteger(atOnce) || atOnce < 1) throw new InvalidStrategyError('atOnce is a whole number from 1 up');
  if (!Array.isArray(strategies)) throw new InvalidStrategyError('strategies must be a list');
  const seen = new Set(builtIn);
  // Array.from also visits a hole in the list, which map would skip.
  return Array.from(strategies, (one, at) => {
    const own = admit(one, `strategy ${String(at + 1)}`);
    const column = own.name.trim().toLowerCase();
    if (seen.has(column)) throw new InvalidStrategyError(`there is already a column called "${own.name}"`);
    seen.add(column);
    return own;
  });
}

function admit(one: Strategy, which: string): Strategy {
  if (typeof one !== 'object' || one === null) throw new InvalidStrategyError(`${which} is not a strategy`);
  const { name, judge, sameEveryTime, number } = one;
  if (typeof name !== 'string' || name.trim() === '') throw new InvalidStrategyError(`${which} needs a name, which becomes its column`);
  if (typeof judge !== 'function') throw new InvalidStrategyError(`strategy "${name}" has no judge, the function that gives the verdict`);
  if (sameEveryTime !== undefined && typeof sameEveryTime !== 'boolean') throw new InvalidStrategyError(`strategy "${name}": sameEveryTime is true or false`);
  // Only for plain objects: a strategy may also be an object of your own class, with fields that are its own business.
  const isPlain = [Object.prototype, null].includes(Object.getPrototypeOf(one) as object | null);
  const unknown = isPlain ? Object.keys(one).filter((key) => !known.includes(key)) : [];
  if (unknown.length > 0) throw new InvalidStrategyError(`strategy "${name}" has "${unknown.join('", "')}", which means nothing here. It can have: ${known.join(', ')}`);
  // Asked on the object it came from, because the judge of a class needs its own fields.
  return { name, judge: boundTo(one, judge), ...(sameEveryTime !== undefined && { sameEveryTime }), ...(number !== undefined && { number: admitKind(name, number) }) };
}

function admitKind(name: string, kind: NumberKind): NumberKind {
  const refuse = (why: string): never => { throw new InvalidStrategyError(`strategy "${name}": ${why}`); };
  if (typeof kind !== 'object' || kind === null) return refuse("number says what is counted, such as { unit: 'of the right notes', better: 'more' }. The number of a run is what judge gives back");
  const { unit, better, ...rest } = kind;
  if (Object.keys(rest).length > 0) return refuse(`number has "${Object.keys(rest).join('", "')}", which means nothing here. It can have: unit, better`);
  if (unit !== undefined && (typeof unit !== 'string' || unit.trim() === '')) return refuse('the unit of its number is a text, such as "of the right notes"');
  if (better !== undefined && better !== 'more' && better !== 'less') return refuse('better is "more" or "less"');
  return { ...(unit !== undefined && { unit }), ...(better !== undefined && { better }) };
}
