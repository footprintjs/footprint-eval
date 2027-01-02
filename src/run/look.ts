import { join } from 'node:path';

import { readRecording } from '../recording/index.js';
import { inFull, linesOf } from '../report/index.js';
import { isAbout } from './about.js';
import { namesIn, readJson } from './disk.js';
import { InvalidRunError } from './error.js';
import { ASIDE, fileName, isNamedAsRun, nthOf, pathOf } from './names.js';
import { readPlan, whatChanged, type Plan } from './plan.js';
import type { Kept, RunSettings, Wanted } from './types.js';

/** A run that is not asked about now. It cost money all the same. */
export interface Beside {
  readonly path: string;
  /** Whose run it is, when that version is asked now. Nothing for a run of another version, or one that was set aside. */
  readonly version?: string;
}

/** What is in a folder. */
export interface Found {
  readonly plan?: Plan;
  /** Runs of all versions and questions, without those that were set aside. */
  readonly all: number;
  /** The runs of these versions and these questions, also when there are more of them than are wanted now. */
  readonly kept: readonly Kept[];
  /** Every other run in the folder. */
  readonly beside: readonly Beside[];
}

interface Inside {
  readonly folder: string;
  readonly runs: readonly string[];
  readonly aside: readonly string[];
}
/** The names of the runs in the folder of every version. */
const insideOf = (savedIn: string, folders: readonly string[]): Promise<readonly Inside[]> =>
  Promise.all(folders.map(async (folder) => {
    const [runs, aside] = (await Promise.all([namesIn(join(savedIn, folder)), namesIn(join(savedIn, folder, ASIDE))])).map(({ files }) => files.filter((file) => file.endsWith('.json')));
    return { folder, runs: runs!, aside: aside! };
  }));
const countOfAll = (inside: readonly Inside[]): number => inside.reduce((sum, { runs }) => sum + runs.length, 0);

/** How many runs a folder holds, without those that were set aside. */
export const countRuns = async (savedIn: string): Promise<number> => countOfAll(await insideOf(savedIn, (await namesIn(savedIn)).folders));

/** Reads what a folder holds. It refuses one with other files in it, one whose runs were asked something else under the same id, and a file that is not about its question. */
export async function lookInto({ savedIn, cases, versions }: Pick<RunSettings, 'savedIn' | 'cases' | 'versions'>): Promise<Found> {
  const { files, folders } = await namesIn(savedIn);
  if (files.length + folders.length === 0) return { all: 0, kept: [], beside: [] };
  const plan = await readPlan(savedIn);
  const inside = await insideOf(savedIn, folders);
  const all = countOfAll(inside);
  const changed = plan !== undefined && all > 0 ? whatChanged(plan, cases) : undefined;
  if (changed !== undefined) throw new InvalidRunError(linesOf([changed]));
  const owner = new Map(Object.keys(versions).map((version) => [fileName(version), version]));
  const wanted = Object.keys(versions).flatMap((version) =>
    cases.flatMap(({ id, question, after = [] }) =>
      (inside.find(({ folder }) => folder === fileName(version))?.runs ?? []).flatMap((file): readonly Wanted[] => { const nth = nthOf(file, id); return nth === undefined ? [] : [{ version, id, asks: [...after, question], nth }]; }).sort((a, b) => a.nth - b.nth)));
  // Without a plan, only a run shows that this folder is for runs, whatever it was asked.
  if (plan === undefined && wanted.length === 0 && !(await holdsRun(savedIn, inside))) throw new InvalidRunError(`${savedIn} holds other files already. Take a folder that is only for these runs`);
  const kept: Kept[] = [];
  for (const one of wanted) kept.push({ ...one, file: await readRun(savedIn, one) });
  const places = new Set(wanted.map((one) => pathOf(savedIn, one)));
  const beside = inside.flatMap(({ folder, runs, aside }): readonly Beside[] => {
    const version = owner.get(folder);
    return [...runs.map((file) => ({ path: join(savedIn, folder, file), ...(version !== undefined && { version }) })).filter(({ path }) => !places.has(path)), ...aside.map((file) => ({ path: join(savedIn, folder, ASIDE, file) }))];
  });
  return { ...(plan && { plan }), all, kept, beside };
}

/** Is there a file that is named as runs are named here, and is one? */
async function holdsRun(savedIn: string, inside: readonly Inside[]): Promise<boolean> {
  for (const path of inside.flatMap(({ folder, runs }) => runs.filter(isNamedAsRun).map((file) => join(savedIn, folder, file))))
    if (typeof readRecording(await readJson(path).catch(() => undefined)) !== 'string') return true;
  return false;
}

async function readRun(savedIn: string, one: Wanted): Promise<unknown> {
  const path = pathOf(savedIn, one);
  const file = await readJson(path);
  const run = readRecording(file);
  const again = 'Take it out of the folder, and that run is made again';
  if (typeof run === 'string') throw new InvalidRunError(`${path} is no run that can be judged: ${run}. ${again}`);
  // A file that somebody copied to the wrong place. The id alone would not show it.
  const inWords = (question: string, before: readonly string[]): string => `"${inFull(question, before.length === 0 ? undefined : before)}"`;
  if (!isAbout(one, run)) throw new InvalidRunError(linesOf([`${path} asks ${inWords(run.question, (run.before ?? []).map((earlier) => earlier?.question ?? 'something that nobody knows'))}, and not ${inWords(one.asks.at(-1)!, one.asks.slice(0, -1))}. ${again}`]));
  return file;
}
