import { join } from 'node:path';

import type { Case } from '../expectation/index.js';
import { inFull } from '../report/index.js';
import { isBag } from '../recording/index.js';
import { readJson, writeJson } from './disk.js';
import { InvalidRunError } from './error.js';

/** The file in which a folder keeps what was asked. */
export const PLAN = 'plan.json';
const FORMAT = 'footprint-eval.runs.v1';

type Question = Pick<Case, 'id' | 'question' | 'after'>;
/** What the runs in a folder were asked. A saved run knows its question, and not under which id it was asked. */
export interface Plan {
  readonly format: typeof FORMAT;
  readonly cases: readonly Question[];
}

const isText = (value: unknown): value is string => typeof value === 'string';
const isQuestion = (value: unknown): value is Question => isBag(value) && isText(value['id']) && isText(value['question']) && (value['after'] === undefined || (Array.isArray(value['after']) && value['after'].every(isText)));
const isPlan = (value: unknown): value is Plan => isBag(value) && value['format'] === FORMAT && Array.isArray(value['cases']) && value['cases'].every(isQuestion);

/** Reads the plan of a folder. Nothing when it has none. */
export async function readPlan(savedIn: string): Promise<Plan | undefined> {
  const path = join(savedIn, PLAN);
  const plan = await readJson(path).catch((error: unknown) => { if (error instanceof InvalidRunError) return 'damaged'; throw error; });
  if (plan !== undefined && !isPlan(plan)) throw new InvalidRunError(`${path} is damaged, or not from this version of footprint-eval. If it comes from footprint-eval, delete it and start again with goOn: true: every run says itself what it was asked. If not, take another folder`);
  return plan;
}

/** Writes down what is asked now, and keeps the questions from before whose runs are still there. */
export async function writePlan(savedIn: string, before: Plan | undefined, cases: readonly Case[]): Promise<void> {
  const asked = new Map<string, Question>([...(before?.cases ?? []), ...cases].map(({ id, question, after }) => [id, { id, question, ...(after && { after }) }]));
  await writeJson(join(savedIn, PLAN), { format: FORMAT, cases: [...asked.values()] } satisfies Plan);
}

const asks = ({ question, after = [] }: Question): string => JSON.stringify([...after, question]);

/** Which questions changed since these runs were made, and stand under the same id. Nothing when none did. */
export function whatChanged({ cases: before }: Plan, cases: readonly Case[]): string | undefined {
  const was = new Map(before.map((one) => [one.id, one]));
  const changed = cases.flatMap((one) => { const old = was.get(one.id); return old === undefined || asks(old) === asks(one) ? [] : [{ one, old }]; });
  const [first] = changed;
  if (first === undefined) return undefined;
  const { one, old } = first;
  const others = changed.length === 1 ? '' : ` The same is true of ${changed.slice(1).map(({ one: { id } }) => `"${id}"`).join(', ')}.`;
  return `"${one.id}" asked "${inFull(old.question, old.after)}" when these runs were made, and now it asks "${inFull(one.question, one.after)}".${others} Give a changed question a new id, or take another folder`;
}
