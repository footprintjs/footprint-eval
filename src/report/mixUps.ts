import type { CaseResult } from '../judge/index.js';
import type { MixUp, SameSetUp } from '../mixUp/index.js';
import { countOf } from './lines.js';

const most = 5;
/** The first five, and how many more there are. */
function some(all: readonly string[]): string {
  const named = [...all.slice(0, most), ...(all.length > most ? [`${String(all.length - most)} more`] : [])];
  return named.length < 2 ? named.join('') : `${named.slice(0, -1).join(', ')} and ${named.at(-1)!}`;
}

/** One file of the other version, or one that was built otherwise, as a sentence. `whose` tells two versions apart. */
export function mixUpLine({ at, of, field, here, others, sameQuestion, also, otherVersion }: MixUp, whose = ''): string {
  const version = whose === '' ? '' : ` of the ${whose} version`;
  const other = `the ${whose === '' ? 'other' : whose === 'old' ? 'new' : 'old'} version`;
  const [has, differs] = at.length === 1 ? ['has', 'differs'] : ['have', 'differ'];
  const what = otherVersion === undefined ? `${has} another set-up` : otherVersion === 'these' ? `${has} the set-up of ${other}` : `${differs} from ${other}, while most do not`;
  const files = `file${at.length === 1 ? '' : 's'} ${some(at.map((one) => String(one + 1)))}`;
  return `${String(at.length)} of ${countOf(of, 'file')}${version} ${what}: ${field} is ${here} there and ${others} in the others${sameQuestion ? ' that were asked the same' : ''} (${files}).${also.length > 0 ? ` Also different: ${some(also)}.` : ''}`;
}

/** The same for a page that shows one version at a time, with the questions that are about these files. */
export const mixUpRemarks = (mixUps: readonly MixUp[] = []): readonly string[] => mixUps.map((one) => `${mixUpLine(one)}${one.cases.length > 0 ? ` The result of ${some(one.cases)} rests on it.` : ''}`);

/** Every mix-up in the files of one version. */
export const mixUpLines = (mixUps: readonly MixUp[] = [], whose = ''): readonly string[] => mixUps.map((one) => mixUpLine(one, whose));

/** Said when two versions cannot be told apart by what their files describe. */
export const sameSetUpLines = (same: SameSetUp | undefined): readonly string[] =>
  same === undefined ? [] : same.onlyFor !== undefined ? [`For ${some(same.onlyFor)} both versions describe the same set-up, and for other questions they do not. That is no mistake if your change is only meant for some questions, like an instruction with a condition. If it is meant for all, these files are from one version.`] : [`Both versions describe the same set-up${same.notCompared.length > 0 ? `, apart from what was not compared, because it can change by itself, is hidden, or is known of one version only (${some(same.notCompared)})` : ''}. If you changed something that a run does not write down, such as the code of a tool, this is no mistake.`];

/** How many runs of a case come from such files, or nothing when none does. */
export function restsOn({ runs }: CaseResult, mixUps: readonly MixUp[] = [], whose = ''): readonly string[] {
  const odd = new Set(mixUps.flatMap(({ runs: some }) => some));
  const count = runs.filter(({ runId }) => runId !== undefined && odd.has(runId)).length;
  return count === 0 ? [] : [`${String(count)} of ${countOf(runs.length, 'run')}${whose === '' ? '' : ` of the ${whose} version`} ${count === 1 ? 'has' : 'have'} another set-up`];
}
