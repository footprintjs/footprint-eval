import type { SavedRun } from '../recording/index.js';
import { known, mayFit, rowsOf } from './fields.js';
import { askedIn, filesOf } from './find.js';
import { shown } from './shown.js';
import type { MixUp } from './types.js';
import { usualOf } from './usual.js';

/** Does this run describe another set-up than most of the runs before it? Nothing when it does not. It is compared with runs of the same question, when there are any. Here a number in the system text counts too, because nobody can tell a date from a changed limit. */
export function otherSetUp(before: readonly SavedRun[], run: SavedRun): Pick<MixUp, 'field' | 'here' | 'others' | 'also'> | undefined {
  const same = before.filter((one) => askedIn(one) === askedIn(run));
  const rows = rowsOf(filesOf({ runs: [...(same.length > 0 ? same : before), run], refused: [] }));
  const differs = rows.flatMap((row) => {
    const { path, said } = row;
    const others = known(said.slice(0, -1));
    // A text that was never the same for all questions says nothing about a question that is new.
    const [here, usual] = [said.at(-1), same.length === 0 && mayFit(row) && new Set(others).size > 1 ? undefined : usualOf(others)];
    return here === undefined || usual === undefined || here === usual ? [] : [{ path, here, usual }];
  });
  const [first, ...also] = differs;
  if (first === undefined) return undefined;
  const [here, others] = shown(first.here, first.usual);
  return { field: first.path, here, others, also: also.map(({ path }) => path) };
}
