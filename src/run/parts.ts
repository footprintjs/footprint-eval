import { countOf, linesOf } from '../report/index.js';
import type { RunParts } from './chart.js';
import { readJson } from './disk.js';
import { InvalidRunError } from './error.js';
import { holdFolder } from './lock.js';
import { countRuns, type Found } from './look.js';
import { makerFor, type Built, type Made } from './make.js';
import { pathOf } from './names.js';
import { inTurns } from './order.js';
import { writePlan } from './plan.js';
import { purseFor } from './purse.js';
import type { RunSettings } from './types.js';
import { aboutThem, costSentence, endSentence, luckSentence, nameOf, planSentence } from './words.js';

/** What the flowchart needs to do its steps, and what it leaves behind. */
export interface Job {
  readonly parts: RunParts;
  readonly made: readonly Made[];
  readonly told: readonly string[];
  /** How many runs are missing in the folder before it starts. */
  readonly toMake: number;
  /** Why it could not go on. Everything that was made until then is saved. */
  readonly trouble: () => unknown;
  /** Lets go of the folder. To be called at the end, whatever happened. */
  readonly close: () => Promise<void>;
}

/** Puts the steps together for these settings and this folder. */
export function jobFor(settings: Required<Pick<RunSettings, 'tell'>> & RunSettings, found: Found): Job {
  const { cases, times, atMost, savedIn, goOn, prices, limit } = settings;
  const versions = Object.keys(settings.versions);
  // Counted and not listed, because a mistyped `times` can be a list that no computer holds.
  const toMake = cases.length * versions.length * times - found.kept.filter(({ nth }) => nth <= times).length;
  const more = (version: string, id: string): number => found.kept.filter((one) => one.version === version && one.id === id && one.nth > times).length;
  const known: Built[] = found.kept.map((one) => ({ version: one.version, file: one.file, path: pathOf(savedIn, one) }));
  const [make, purse, made, told] = [makerFor(settings, known), prices && purseFor(prices, limit), [] as Made[], [] as string[]];
  let [isFull, trouble, close]: [boolean, unknown, () => Promise<void>] = [false, undefined, async () => undefined];

  const tell = (sentence: string): void => { const line = linesOf([sentence]); told.push(line); settings.tell(line); };
  /** Without a cost for every run, a limit would be an empty promise. */
  const noCost = (file: unknown): string | undefined => { const why = purse?.count(file); return limit === undefined || why === undefined ? undefined : `The limit cannot be kept, because the cost of a run is not known: ${why}`; };

  async function whyNot(): Promise<string | undefined> {
    if (found.all > 0 && goOn !== true) return `${savedIn} holds ${countOf(found.all, 'run')} already${aboutThem(found.kept)}. With goOn: true they are kept, and only the missing ones are made. To make all of them anew, take another folder`;
    if (toMake > atMost) return `${String(toMake)} runs are to be made, and atMost allows ${String(atMost)}`;
    const why = found.kept.map(({ file }) => noCost(file)).find((one) => one !== undefined);
    if (why !== undefined) return why;
    // What was asked otherwise was paid for too, and was made by these versions or by others.
    for (const { path, version } of found.beside) {
      if (version === undefined && purse === undefined) continue;
      const file = await readJson(path);
      const unknown = noCost(file);
      if (unknown !== undefined) return `${unknown} (${path})`;
      if (version !== undefined) known.push({ version, file, path });
    }
    return undefined;
  }

  const parts: RunParts = {
    look: async () => {
      const why = await whyNot().catch((error: unknown) => { if (error instanceof InvalidRunError) return error.message; throw error; });
      const isThere = new Set(found.kept.map(nameOf));
      return why === undefined ? { missing: inTurns(cases, versions, times).filter((one) => !isThere.has(nameOf(one))) } : { whyNot: why };
    },
    begin: async () => {
      try {
        close = await holdFolder(savedIn);
        if ((await countRuns(savedIn)) !== found.all) throw new InvalidRunError(`${savedIn} holds other runs now than a moment ago, so another program was at work there. Start again`);
        tell(planSentence({ cases: cases.length, versions: versions.length, times, savedIn }, found.kept, toMake));
        const luck = luckSentence(cases.length, versions.length, times + Math.min(...versions.flatMap((version) => cases.map(({ id }) => more(version, id)))));
        if (luck !== undefined) tell(luck);
        await writePlan(savedIn, found.plan, cases);
      } catch (error) {
        trouble = error;
      }
    },
    make: async (wanted) => {
      isFull ||= purse?.hasRoom() === false;
      if (isFull || trouble !== undefined) return 'not made';
      try {
        const run = await make(wanted);
        made.push(run);
        if (run.stop !== undefined) throw run.stop;
        const why = noCost(run.file);
        if (why !== undefined) throw new InvalidRunError(why);
        return run.hasFailed ? 'failed' : 'made';
      } catch (error) {
        // Thrown only after the flowchart is through, so that its record is whole.
        trouble = error;
        return 'not made';
      }
    },
    end: () => {
      if (trouble === undefined || made.length > 0) tell(endSentence(made, found.kept));
      if (purse === undefined || trouble !== undefined) return;
      tell(costSentence({ ...purse.sum(), limit: limit ?? Infinity, runs: found.kept.length + found.beside.length + made.length, missing: toMake - made.length }));
    },
  };
  return { parts, made, told, toMake, trouble: () => trouble, close: () => close() };
}
