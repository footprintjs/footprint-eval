import { fieldsIn, known, mayFit, saidIn, type Field, type Files, type Said } from './fields.js';

/** Some files of one version: their places among all of them, and what each says. */
export interface Side {
  readonly at: readonly number[];
  readonly said: Said;
}
/** One field in two versions, for all files or for those that were asked one question. */
export interface Pair extends Field {
  readonly question?: string;
  readonly mine: Side;
  readonly theirs: Side;
}

/** The same pair, seen from the other version. */
export const turned = ({ mine, theirs, ...field }: Pair): Pair => ({ ...field, mine: theirs, theirs: mine });

/** The places of the files, by what they were asked. */
export function placesIn({ questions }: Files): ReadonlyMap<string, readonly number[]> {
  const places = new Map<string, number[]>();
  questions.forEach((question, at) => places.set(question, [...(places.get(question) ?? []), at]));
  return places;
}

/** What each question gets when a version says one and the same thing to it every time. Nothing when it does not. */
function answersIn(said: Said, { questions }: Files): ReadonlyMap<string, string> | undefined {
  const answers = new Map<string, string>();
  for (const [at, value] of said.entries()) {
    if (value === undefined) continue;
    if ((answers.get(questions[at]!) ?? value) !== value) return undefined;
    answers.set(questions[at]!, value);
  }
  return answers;
}

/** Does this fit the question, in the same way in both versions? Only when two questions that both were asked get different things, and each of them the same in both. One question alone shows nothing. */
export function goesWithTheQuestion(mine: Said, theirs: Said, files: { readonly mine: Files; readonly theirs: Files }): boolean {
  const [here, there] = [answersIn(mine, files.mine), answersIn(theirs, files.theirs)];
  if (here === undefined || there === undefined) return false;
  const shared = [...here].filter(([question]) => there.has(question));
  return new Set(shared.map(([, value]) => value)).size > 1 && shared.every(([question, value]) => there.get(question) === value);
}

/** Every field of two versions, and which of them go with the question in the same way. What may fit the question is compared question by question, and everything else in all files at once. */
export function pairsOf(mine: Files, theirs: Files): { readonly pairs: readonly Pair[]; readonly settled: ReadonlySet<string> } {
  const [here, there] = [placesIn(mine), placesIn(theirs)];
  const settled = new Set<string>();
  const side = (said: Said, at: readonly number[] = []): Side => ({ at, said: at.map((one) => said[one]) });
  const pairs = fieldsIn([...mine.setUps, ...theirs.setUps]).flatMap((field): readonly Pair[] => {
    const [said, other] = [mine.setUps.map((one) => saidIn(one, field)), theirs.setUps.map((one) => saidIn(one, field))];
    const goes = known(said).length > 0 && goesWithTheQuestion(said, other, { mine, theirs });
    if (goes) settled.add(field.path);
    if (!goes && !mayFit(field)) return [{ ...field, mine: side(said, [...said.keys()]), theirs: side(other, [...other.keys()]) }];
    return [...new Set([...here.keys(), ...there.keys()])].map((question) => ({ ...field, question, mine: side(said, here.get(question)), theirs: side(other, there.get(question)) }));
  });
  return { pairs, settled };
}
