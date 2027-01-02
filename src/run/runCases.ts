import { admitSettings } from './admit.js';
import { InvalidRunError } from './error.js';
import type { RunResult, RunSettings } from './types.js';

/**
 * Asks every version every question, as often as you say, with a new agent for every run, and saves each run as a file.
 * The versions take turns, so a slow minute meets all of them. Called again with the same folder and `goOn: true`, it makes only the runs that are missing.
 */
export async function runCases<Name extends string>(given: RunSettings<Name>): Promise<RunResult<Name>> {
  const settings = admitSettings(given);
  // Loaded only now, so that opening this door loads nothing big.
  const [{ runsChart }, { runChart }, { lookInto }, { jobFor }] = await Promise.all([import('./chart.js'), import('../running/index.js'), import('./look.js'), import('./parts.js')]);
  const found = await lookInto(settings);
  const { parts, made, told, toMake, trouble, close } = jobFor(settings, found);
  const { state: { whyNot } } = await runChart<{ readonly whyNot?: string }>(runsChart(parts, toMake)).finally(close);
  if (whyNot !== undefined) throw new InvalidRunError(whyNot);
  if (trouble() !== undefined) throw trouble();
  const filesOf = (name: string): readonly unknown[] => [...found.kept, ...made].filter(({ version }) => version === name).map(({ file }) => file);
  return {
    runs: Object.fromEntries(Object.keys(settings.versions).map((name) => [name, filesOf(name)])) as Readonly<Record<Name, readonly unknown[]>>,
    made: made.length,
    failed: made.filter(({ hasFailed }) => hasFailed).length,
    found: found.kept.length,
    missing: toMake - made.length,
    told,
  };
}
