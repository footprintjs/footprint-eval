import { isCalled, isHidden, nothing, parts, type Part, type SetUp } from './types.js';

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

/** What `.system()` and `.steering()` say. */
export const systemText = 'systemText';
/** What instructions and facts add to it. */
export const added = 'instructions and facts';
/** The name of the field that holds what was taken out of such a text. */
export const datesIn = (path: string): string => `numbers and dates in ${path}`;
/** Can this change while nobody changes the agent, as the day or the version of AgentFootprint does? Then it is named, and decides nothing. */
export const isWeak = ({ part, path }: Field): boolean => part === 'made with' || [systemText, added].some((text) => isCalled(datesIn(text), path));
/** Can this fit the question? An instruction, a tool or a fact may be there for some questions only, and an agent can be built anew for each. A model, a memory or a limit is the same for all of them. */
export const mayFit = ({ part, path }: Field): boolean => isCalled('first call', part) && !isCalled('temperature', path);

/** What is said, without the files that do not know it. */
export const known = (said: Said): readonly string[] => said.filter((one) => one !== undefined);

/** What one file says in a field. Nothing when it does not know that part, or hides it. */
export function saidIn(setUp: SetUp, { part, path }: Field): string | undefined {
  const fields = setUp[part];
  const value = fields?.get(path) ?? nothing;
  return fields === undefined || isHidden(value) ? undefined : value;
}

/** Every field that one of these files has, in the order in which a difference is looked for. */
export function fieldsIn(setUps: readonly SetUp[]): readonly Field[] {
  const all = [...new Set(setUps.flatMap((one) => Object.keys(one) as Part[]))];
  const sorted = parts.flatMap((wanted) => all.filter((part) => isCalled(wanted, part)));
  return sorted.flatMap((part) => [...new Set(setUps.flatMap((one) => [...(one[part]?.keys() ?? [])]))].map((path) => ({ part, path })));
}

/** Every field of one version. */
export const rowsOf = ({ setUps }: Files): readonly Row[] => fieldsIn(setUps).map((field) => ({ ...field, said: setUps.map((one) => saidIn(one, field)) }));
