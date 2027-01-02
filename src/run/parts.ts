import { linesOf } from '../report/index.js';
import type { RunParts } from './chart.js';
import { InvalidRunError } from './error.js';
import type { Found } from './look.js';
import { makerFor, type Made } from './make.js';
import { inTurns } from './order.js';
import { writePlan } from './plan.js';
import { purseFor } from './purse.js';
import type { RunSettings } from './types.js';
import { costSentence, endSentence, luckSentence, nameOf, planSentence, whenMade } from './words.js';

/** What the flowchart needs to do its steps, and what it leaves behind. */
export interface Job {
  readonly parts: RunParts;
  readonly made: readonly Made[];
  readonly told: readonly string[];
  /** How many runs are missing in the folder before it starts. */
  readonly toMake: number;
  /** Why it could not go on. Everything that was made until then is saved. */
  readonly trouble: () => unknown;
}

/** Puts the steps together for these settings and this folder. */
export function jobFor(settings: Required<Pick<RunSettings, 'tell'>> & RunSettings, found: Found): Job {
  const { cases, times, atMost, savedIn, goOn, prices, limit } = settings;
  const versions = Object.keys(settings.versions);
  const isThere = new Set(found.kept.map(nameOf));
  const missing = inTurns(cases, versions, times).filter((one) => !isThere.has(nameOf(one)));
  const [make, purse, made, told] = [makerFor(settings, found.kept), prices && purseFor(prices, limit), [] as Made[], [] as string[]];
  let [isFull, trouble]: [boolean, unknown] = [false, undefined];

  const tell = (sentence: string): void => { const line = linesOf([sentence]); told.push(line); settings.tell(line); };
  /** Without a cost for every run, a limit would be an empty promise. */
  const noCost = (file: unknown): string | undefined => { const why = purse?.count(file); return limit === undefined || why === undefined ? undefined : `The limit cannot be kept, because the cost of a run is not known: ${why}`; };

  function whyNot(): string | undefined {
    if (found.all > 0 && goOn !== true) return `${savedIn} holds ${String(found.all)} runs already,${whenMade(found.kept)}. With goOn: true they are kept, and only the missing ones are made. To make all of them anew, take another folder`;
    if (missing.length > atMost) return `${String(missing.length)} runs are to be made, and atMost allows ${String(atMost)}`;
    return found.kept.map(({ file }) => noCost(file)).find((why) => why !== undefined);
  }

  const parts: RunParts = {
    look: () => { const why = whyNot(); return why === undefined ? { missing } : { whyNot: why }; },
    begin: async () => {
      tell(planSentence({ cases: cases.length, versions: versions.length, times, savedIn }, found.kept, missing.length));
      const luck = luckSentence(cases.length, versions.length, times);
      if (luck !== undefined) tell(luck);
      await writePlan(savedIn, found.plan, cases);
    },
    make: async (wanted) => {
      isFull ||= purse?.hasRoom() === false;
      if (isFull || trouble !== undefined) return 'not made';
      try {
        const run = await make(wanted);
        made.push(run);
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
      tell(costSentence({ spent: purse.spent(), dearest: purse.dearest(), limit: limit ?? Infinity, runs: found.kept.length + made.length, missing: missing.length - made.length }));
    },
  };
  return { parts, made, told, toMake: missing.length, trouble: () => trouble };
}
