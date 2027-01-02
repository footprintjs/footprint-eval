import { fieldsIn, known, mayFit, saidIn, systemText, type Field, type Files, type Said } from './fields.js';
import { isCalled } from './types.js';
import { majorityOf } from './usual.js';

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

/** The places of the files, by what they were asked. */
export function placesIn({ questions }: Files): ReadonlyMap<string, readonly number[]> {
  const places = new Map<string, number[]>();
  questions.forEach((question, at) => places.set(question, [...(places.get(question) ?? []), at]));
  return places;
}

/** What each question gets: what most files say that were asked it, so one file in the wrong place hides nothing. Nothing at all when the files of a question do not agree. */
function answersIn(said: Said, files: Files): ReadonlyMap<string, string> | undefined {
  const answers = new Map<string, string>();
  for (const [question, places] of placesIn(files)) {
    const values = known(places.map((at) => said[at]));
    const most = majorityOf(values);
    if (most !== undefined) answers.set(question, most);
    else if (values.length > 0) return undefined;
  }
  return answers;
}

/**
 * Does this go with the question in both versions? Each has to say different things to the questions that both were asked.
 * Where the two differ, both have to say something that the other never says. Otherwise it may be a file in the wrong place. One question alone shows nothing.
 */
export function goesWithTheQuestion(mine: Said, theirs: Said, files: { readonly mine: Files; readonly theirs: Files }): boolean {
  const [here, there] = [answersIn(mine, files.mine), answersIn(theirs, files.theirs)];
  if (here === undefined || there === undefined) return false;
  const shared = [...here].flatMap(([question, one]) => (there.has(question) ? [[one, there.get(question)!] as const] : []));
  const [all, others] = [new Set(shared.map(([one]) => one)), new Set(shared.map(([, other]) => other))];
  return all.size > 1 && others.size > 1 && shared.every(([one, other]) => one === other || (!others.has(one) && !all.has(other)));
}

/** Does this version choose by the question, without one exception? Then it says the same to each every time, and not the same to all. */
function choosesAlways(said: Said, files: Files): boolean {
  const answers = answersIn(said, files);
  return new Set(answers?.values()).size > 1 && said.every((value, at) => value === undefined || value === answers!.get(files.questions[at]!));
}

/** Does this version say one and the same thing, whatever it was asked? One question alone shows nothing. */
function isOneForAll(said: Said, { questions }: Files): boolean {
  const asked = new Set(questions.filter((_, at) => said[at] !== undefined));
  return asked.size > 1 && new Set(known(said)).size === 1;
}

/** Every field of two versions, side by side. */
export interface Pairs {
  /** What may fit the question is compared question by question, and everything else in all files at once. A system text counts as one for all as soon as one of the versions has it so. */
  readonly pairs: readonly Pair[];
  /** The fields that go with the question in both versions. */
  readonly settled: ReadonlySet<string>;
  /** What is compared in all files, and is chosen by the question in one of the versions. Nobody can tell that from a mix-up, so here it stands question by question too. */
  readonly again: readonly Pair[];
}

/** The same, seen from the other version. */
export function turned({ pairs, settled, again }: Pairs): Pairs {
  const turn = ({ mine, theirs, ...field }: Pair): Pair => ({ ...field, mine: theirs, theirs: mine });
  return { pairs: pairs.map(turn), settled, again: again.map(turn) };
}

/** Puts two versions side by side, field by field. */
export function pairsOf(mine: Files, theirs: Files): Pairs {
  const [here, there] = [placesIn(mine), placesIn(theirs)];
  const settled = new Set<string>();
  const again: Pair[] = [];
  const side = (said: Said, at: readonly number[] = []): Side => ({ at, said: at.map((one) => said[one]) });
  const pairs = fieldsIn([...mine.setUps, ...theirs.setUps]).flatMap((field): readonly Pair[] => {
    const [said, other] = [mine.setUps.map((one) => saidIn(one, field)), theirs.setUps.map((one) => saidIn(one, field))];
    const goes = goesWithTheQuestion(said, other, { mine, theirs });
    if (goes) settled.add(field.path);
    const isForAll = !mayFit(field) || (isCalled(systemText, field.path) && (isOneForAll(said, mine) || isOneForAll(other, theirs)));
    const byQuestion = (): readonly Pair[] => [...new Set([...here.keys(), ...there.keys()])].map((question) => ({ ...field, question, mine: side(said, here.get(question)), theirs: side(other, there.get(question)) }));
    if (goes || !isForAll) return byQuestion();
    if (choosesAlways(said, mine) || choosesAlways(other, theirs)) again.push(...byQuestion());
    return [{ ...field, mine: side(said, [...said.keys()]), theirs: side(other, [...other.keys()]) }];
  });
  return { pairs, settled, again };
}
