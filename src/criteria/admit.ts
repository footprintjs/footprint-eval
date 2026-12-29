import type { JudgeColumn } from './types.js';

const needed: readonly string[] = ['name', 'asks', 'good', 'bad'];
const known: readonly string[] = [...needed, 'cannotTell', 'seesExpected', 'seesTools'];
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/** Refuses a column that does not say what is asked, what is good and what is bad. Who asks brings the kind of error. It gives back a copy. */
export function admitColumn(given: JudgeColumn, Refusal: new (why: string) => Error): JudgeColumn {
  if (typeof given !== 'object' || given === null) throw new Refusal('a column for the judge has name, asks, good and bad');
  const which = isText(given.name) ? `the column "${given.name}"` : 'a column for the judge';
  const unknown = Object.keys(given).filter((key) => !known.includes(key));
  if (unknown.length > 0) throw new Refusal(`${which} has "${unknown.join('", "')}", which means nothing here. It can have: ${known.join(', ')}`);
  for (const key of needed) if (!isText((given as unknown as Readonly<Record<string, unknown>>)[key])) throw new Refusal(`${which} needs "${key}", in words`);
  if (given.cannotTell !== undefined && !isText(given.cannotTell)) throw new Refusal(`${which}: cannotTell is a sentence`);
  for (const key of ['seesExpected', 'seesTools'] as const) if (given[key] !== undefined && typeof given[key] !== 'boolean') throw new Refusal(`${which}: ${key} is true or false`);
  return { ...given };
}
