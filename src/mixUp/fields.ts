import { isHidden, nothing, parts, type Part, type SetUp } from './types.js';

/** One field of a set-up, and in which part of the file it stands. */
export interface Field {
  readonly part: Part;
  readonly path: string;
}

/** What this needs to know of the files of one version: how each agent was built, what it was asked, and which run and which place in the list it has. */
export interface Files {
  readonly setUps: readonly SetUp[];
  readonly questions: readonly string[];
  readonly ids: readonly string[];
  readonly places: readonly number[];
}

/** What every file of one version says in a field. Nothing for one that does not know that part, or hides it. */
export type Said = readonly (string | undefined)[];
/** One field in one version. */
export interface Row extends Field {
  readonly said: Said;
}
/** One field in two versions. */
export interface Pair extends Field {
  readonly mine: Said;
  readonly theirs: Said;
}

/** The name of the field that holds what was taken out of the system text. */
export const dates = 'numbers and dates in systemText';
/** Can this change while nobody changes the agent, as the day or the version of AgentFootprint does? Then it is named, and decides nothing. */
export const isWeak = ({ part, path }: Field): boolean => part === 'made with' || path === dates;

/** What is said, without the files that do not know it. */
export const known = (said: Said): readonly string[] => said.filter((one) => one !== undefined);

function saidIn(setUp: SetUp, { part, path }: Field): string | undefined {
  const fields = setUp[part];
  const value = fields?.get(path) ?? nothing;
  return fields === undefined || isHidden(value) ? undefined : value;
}

/** Every field that one of these files has, in the order in which a difference is looked for. */
const fieldsIn = (setUps: readonly SetUp[]): readonly Field[] => parts.flatMap((part) => [...new Set(setUps.flatMap((one) => [...(one[part]?.keys() ?? [])]))].map((path) => ({ part, path })));

/** Every field of one version. */
export const rowsOf = ({ setUps }: Files): readonly Row[] => fieldsIn(setUps).map((field) => ({ ...field, said: setUps.map((one) => saidIn(one, field)) }));

/** Every field of two versions. */
export const pairsOf = (mine: Files, theirs: Files): readonly Pair[] =>
  fieldsIn([...mine.setUps, ...theirs.setUps]).map((field) => ({ ...field, mine: mine.setUps.map((one) => saidIn(one, field)), theirs: theirs.setUps.map((one) => saidIn(one, field)) }));

/** The same pair, seen from the other version. */
export const turned = ({ mine, theirs, ...field }: Pair): Pair => ({ ...field, mine: theirs, theirs: mine });

/** Do all files of both versions that were asked the same say the same? Then the field may fit the question, and tells no version from the other. At least one question has to be asked in both. */
export function goesWithTheQuestion({ mine, theirs }: Pair, asked: { readonly mine: readonly string[]; readonly theirs: readonly string[] }): boolean {
  const answers = new Map<string, string>();
  let shared = false;
  for (const [said, questions, isSecond] of [[mine, asked.mine, false], [theirs, asked.theirs, true]] as const) {
    const before = new Set(answers.keys());
    for (const [at, value] of said.entries()) {
      if (value === undefined) continue;
      const question = questions[at]!;
      if ((answers.get(question) ?? value) !== value) return false;
      answers.set(question, value);
      shared ||= isSecond && before.has(question);
    }
  }
  return shared;
}
