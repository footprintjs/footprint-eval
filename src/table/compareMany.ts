import { admitCases, type Case } from '../expectation/index.js';
import { readAll } from '../recording/index.js';
import type { Table } from './types.js';

/**
 * Judges any number of versions on the same questions, and puts them side by side in one table.
 * Each is compared with one of them, the first unless you name another with `against`.
 * It reads files only, and calls no agent, no model and no network.
 *
 * @param input.versions for each version a name and its runs, such as `runs` from `runCases`.
 */
export async function compareMany<Name extends string>(input: { readonly cases: readonly Case[]; readonly versions: Readonly<Record<Name, readonly unknown[]>>; readonly against?: NoInfer<Name> }): Promise<Table> {
  const cases = admitCases(input.cases);
  const names = Object.keys(input.versions) as Name[];
  if (names.length < 2) throw new TypeError(`A table needs at least two versions, and there ${names.length === 1 ? `is only "${names[0]!}"` : 'is none'}.`);
  const { against = names[0]! } = input;
  if (!names.includes(against)) throw new TypeError(`There is no version "${against}" to compare with. There are: ${names.join(', ')}.`);
  const columns = names.map((name) => ({ name, read: readAll(input.versions[name]) }));
  // Loaded only now, so that a program that never makes a table does not wait for it.
  const [{ tableChart }, { runChart }] = await Promise.all([import('./chart.js'), import('../running/index.js')]);
  return (await runChart<{ table: Table }>(tableChart(cases, columns, against))).state.table;
}
