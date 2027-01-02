import { isWeak, known, type Files } from './fields.js';
import { placesIn, type Pair, type Side } from './pairs.js';
import { isHidden, type SameSetUp } from './types.js';
import { majorityOf } from './usual.js';

type Compared = 'same' | 'different' | 'not known';

/** One field, in files that can be compared. A text that changes from file to file in both versions is not known. A model that does is a difference. */
function comparedIn(pair: Pair): Compared {
  const [mine, theirs] = [known(pair.mine.said), known(pair.theirs.said)];
  if (mine.length === 0 || theirs.length === 0) return 'not known';
  if (new Set([...mine, ...theirs]).size === 1) return 'same';
  if (isWeak(pair)) return 'not known';
  return pair.question !== undefined && majorityOf(mine) === undefined && majorityOf(theirs) === undefined ? 'not known' : 'different';
}

/** For every field, what each version ever says there. */
function everSaid(pairs: readonly Pair[]): ReadonlyMap<string, { readonly mine: ReadonlySet<unknown>; readonly theirs: ReadonlySet<unknown> }> {
  const all = new Map<string, { readonly mine: Set<unknown>; readonly theirs: Set<unknown> }>();
  for (const { path, mine, theirs } of pairs) {
    const ever = all.get(path) ?? { mine: new Set(), theirs: new Set() };
    for (const one of known(mine.said)) ever.mine.add(one);
    for (const one of known(theirs.said)) ever.theirs.add(one);
    all.set(path, ever);
  }
  return all;
}

/** Do both versions describe one and the same set-up? Only when no file of either says anything else. What is not known is named. */
export function sameSetUpIn(pairs: readonly Pair[], versions: readonly Files[]): SameSetUp | undefined {
  const all = pairs.map((pair) => ({ pair, is: comparedIn(pair) }));
  if (all.some(({ is }) => is === 'different') || !all.some(({ pair, is }) => is === 'same' && !isWeak(pair))) return undefined;
  const hidden = versions.flatMap(({ setUps }) => setUps.flatMap((setUp) => Object.values(setUp).flatMap((fields) => [...(fields ?? [])].filter(([, value]) => isHidden(value)).map(([path]) => path))));
  const ever = everSaid(pairs);
  // A question that only one version was asked. When the other one says the same thing to its own questions, nothing is open.
  const isSaidElsewhere = ({ path, mine, theirs }: Pair): boolean => (mine.at.length === 0 ? theirs.said.every((one) => ever.get(path)!.mine.has(one)) : theirs.at.length === 0 && mine.said.every((one) => ever.get(path)!.theirs.has(one)));
  const open = all.filter(({ pair, is }) => is === 'not known' && !isSaidElsewhere(pair)).map(({ pair }) => pair.path);
  return { notCompared: [...new Set([...hidden, ...open])] };
}

/** The questions for which both versions describe the same set-up, when for another question they clearly do not. Nobody can tell whether the change is only meant for some questions, or whether these are files of one version. */
export function sameOnlyFor(pairs: readonly Pair[], mine: Files, theirs: Files): readonly string[] {
  const strong = pairs.filter((pair) => !isWeak(pair));
  const isApart = (pair: Pair): boolean => { const [one, other] = [majorityOf(known(pair.mine.said)), majorityOf(known(pair.theirs.said))]; return one !== undefined && other !== undefined && one !== other; };
  // A model that is another one in all files is another one for every question.
  if (strong.some((pair) => pair.question === undefined && comparedIn(pair) === 'different' && !known(pair.mine.said).some((value) => pair.theirs.said.includes(value)))) return [];
  const [here, there] = [placesIn(mine), placesIn(theirs)];
  const only = ({ said }: Side, at: readonly number[]): Side => ({ at, said: at.map((one) => said[one]) });
  const shared = [...here.keys()].filter((question) => there.has(question)).map((question) => {
    const some = strong.flatMap((pair): readonly Pair[] => (pair.question === undefined ? [{ ...pair, question, mine: only(pair.mine, here.get(question)!), theirs: only(pair.theirs, there.get(question)!) }] : pair.question === question ? [pair] : []));
    return { question, isSame: some.length > 0 && some.every((pair) => comparedIn(pair) === 'same'), isApart: some.some(isApart) };
  });
  return shared.some((one) => one.isApart) ? shared.filter(({ isSame }) => isSame).map(({ question }) => question) : [];
}
