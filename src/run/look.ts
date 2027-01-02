import { join } from 'node:path';

import { hidesQuestion, readRecording } from '../recording/index.js';
import { linesOf } from '../report/index.js';
import { namesIn, readJson } from './disk.js';
import { InvalidRunError } from './error.js';
import { fileName, nthOf, pathOf } from './names.js';
import { readPlan, whatChanged, type Plan } from './plan.js';
import type { Kept, RunSettings, Wanted } from './types.js';

/** What is in a folder. */
export interface Found {
  readonly plan?: Plan;
  /** Runs of all versions and questions, also of those that are not asked about now. */
  readonly all: number;
  /** The runs of these versions and these questions, also when there are more of them than are wanted now. */
  readonly kept: readonly Kept[];
}

/** Reads what a folder holds. It refuses one with other files in it, one whose runs were asked something else under the same id, and a file that is not about its question. */
export async function lookInto({ savedIn, cases, versions }: Pick<RunSettings, 'savedIn' | 'cases' | 'versions'>): Promise<Found> {
  const { files, folders } = await namesIn(savedIn);
  if (files.length + folders.length === 0) return { all: 0, kept: [] };
  const plan = await readPlan(savedIn);
  if (plan === undefined) throw new InvalidRunError(`${savedIn} holds other files already. Take a folder that is only for these runs`);
  const inside = new Map(await Promise.all(folders.map(async (name) => [name, (await namesIn(join(savedIn, name))).files.filter((file) => file.endsWith('.json'))] as const)));
  const all = [...inside.values()].flat().length;
  const changed = all > 0 ? whatChanged(plan, cases) : undefined;
  if (changed !== undefined) throw new InvalidRunError(linesOf([changed]));
  const wanted = Object.keys(versions).flatMap((version) =>
    cases.flatMap(({ id, question, after = [] }) =>
      (inside.get(fileName(version)) ?? []).flatMap((file): readonly Wanted[] => { const nth = nthOf(file, id); return nth === undefined ? [] : [{ version, id, asks: [...after, question], nth }]; }).sort((a, b) => a.nth - b.nth)));
  const kept: Kept[] = [];
  for (const one of wanted) kept.push({ ...one, file: await readRun(savedIn, one) });
  return { plan, all, kept };
}

async function readRun(savedIn: string, one: Wanted): Promise<unknown> {
  const path = pathOf(savedIn, one);
  const file = await readJson(path);
  const run = readRecording(file);
  // A file that somebody copied to the wrong place. The id alone would not show it.
  if (typeof run !== 'string' && !hidesQuestion(run) && run.question !== one.asks.at(-1)) throw new InvalidRunError(linesOf([`${path} asks "${run.question}", and not "${one.asks.at(-1)!}". Take it out of the folder, and that run is made again`]));
  return file;
}
