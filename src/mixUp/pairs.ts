import { fieldsIn, known, mayFit, saidIn, systemText, type Field, type Files, type Said } from './fields.js';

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

/**
 * Does this go with the question in both versions? Each has to say different things to the questions that both were asked, and to one of them the same.
 * Where they differ, both have to say something that the other never says. Otherwise it may be a file in the wrong place. One question alone shows nothing.
 */
export function goesWithTheQuestion(mine: Said, theirs: Said, files: { readonly mine: Files; readonly theirs: Files }): boolean {
  const [here, there] = [answersIn(mine, files.mine), answersIn(theirs, files.theirs)];
  if (here === undefined || there === undefined) return false;
  const shared = [...here].flatMap(([question, one]) => (there.has(question) ? [[one, there.get(question)!] as const] : []));
  const [all, others] = [new Set(shared.map(([one]) => one)), new Set(shared.map(([, other]) => other))];
  return all.size > 1 && shared.some(([one, other]) => one === other) && shared.every(([one, other]) => one === other || (!others.has(one) && !all.has(other)));
}

/** Does this version say one and the same thing, whatever it was asked? One question alone shows nothing. */
function isOneForAll(said: Said, { questions }: Files): boolean {
  const asked = new Set(questions.filter((_, at) => said[at] !== undefined));
  return asked.size > 1 && new Set(known(said)).size === 1;
}

/** Every field of two versions. What may fit the question is compared question by question, and everything else in all files at once. A system text counts as one for all as soon as one of the versions has it so. */
export function pairsOf(mine: Files, theirs: Files): { readonly pairs: readonly Pair[]; readonly settled: ReadonlySet<string> } {
  const [here, there] = [placesIn(mine), placesIn(theirs)];
  const settled = new Set<string>();
  const side = (said: Said, at: readonly number[] = []): Side => ({ at, said: at.map((one) => said[one]) });
  const pairs = fieldsIn([...mine.setUps, ...theirs.setUps]).flatMap((field): readonly Pair[] => {
    const [said, other] = [mine.setUps.map((one) => saidIn(one, field)), theirs.setUps.map((one) => saidIn(one, field))];
    const goes = goesWithTheQuestion(said, other, { mine, theirs });
    if (goes) settled.add(field.path);
    const isForAll = !mayFit(field) || (field.path === systemText && (isOneForAll(said, mine) || isOneForAll(other, theirs)));
    if (!goes && isForAll) return [{ ...field, mine: side(said, [...said.keys()]), theirs: side(other, [...other.keys()]) }];
    return [...new Set([...here.keys(), ...there.keys()])].map((question) => ({ ...field, question, mine: side(said, here.get(question)), theirs: side(other, there.get(question)) }));
  });
  return { pairs, settled };
}
