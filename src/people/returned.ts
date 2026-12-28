import { InvalidPeopleError } from './error.js';
import { allSaid, calledAs, FORMAT, type Asked, type Judged, type Person, type Returned } from './file.js';

type Bag = Readonly<Record<string, unknown>>;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/** Can this be one press of a button? */
export const isJudged = (one: unknown): one is Judged => isBag(one) && ['question', 'answer', 'column', 'words'].every((key) => isText(one[key])) && allSaid.some((said) => said === one['said']);
/** Can this be a question that a person wrote? */
export const isAsked = (one: unknown): one is Asked => isBag(one) && isText(one['question']) && isText(one['rightAnswer']) && Array.isArray(one['says']) && one['says'].every(isText);

/** What is wrong with a file. Nothing, when it can be used. */
function faultOf(file: unknown, holds: Returned<unknown>['holds'], isItem: (one: unknown) => boolean): string | undefined {
  if (!isBag(file) || !isText(file['format']) || !file['format'].startsWith(FORMAT.replace(/\d+$/, ''))) return 'was not saved by one of these pages. Hand in the parsed file: JSON.parse(text)';
  if (file['format'] !== FORMAT) return 'was saved by another version of the page';
  if (file['holds'] !== holds) return `holds no ${holds}. It comes from the other page`;
  const { by, page, savedAt, items } = file;
  const isWhole = isBag(by) && isText(by['id']) && isText(by['name']) && isText(page) && isText(savedAt) && !Number.isNaN(Date.parse(savedAt)) && Array.isArray(items) && [...items].every(isItem);
  return isWhole ? undefined : 'is damaged';
}

/** One name from two browsers may be one person counted twice, and two names with one id may be two people counted once. Nobody can see that in the result, so both are refused. */
function refuseMixUps(people: readonly Person[]): void {
  const [ids, names] = [new Map<string, string>(), new Map<string, string>()];
  for (const { id, name } of people) {
    const other = names.get(id) ?? name;
    if (calledAs(other) !== calledAs(name)) throw new InvalidPeopleError(`"${other.trim()}" and "${name.trim()}" have the same id in their files, so one would replace the other. If that is one person, give all files one name. If they are two, give one of them another id`);
    if ((ids.get(calledAs(name)) ?? id) !== id) throw new InvalidPeopleError(`files from two browsers are both called "${name.trim()}". If that is one person, leave one of them out. If they are two, give one another name in the file`);
    ids.set(calledAs(name), id);
    names.set(id, name);
  }
}

/**
 * Reads files that came back. One that does not fit stops everything, and is named by its place in the list: left out in silence, a person would be missing.
 */
export function readReturned<Item>(files: readonly unknown[], holds: Returned<Item>['holds'], isItem: (one: unknown) => one is Item): readonly Returned<Item>[] {
  if (!Array.isArray(files)) throw new InvalidPeopleError('files must be a list of parsed files that came back');
  const read = Array.from(files, (file, at) => {
    const fault = faultOf(file, holds, isItem);
    if (fault !== undefined) throw new InvalidPeopleError(`file ${String(at + 1)} ${fault}`);
    return file as Returned<Item>;
  });
  refuseMixUps(read.map(({ by }) => by));
  return read;
}

/** The same order for the same files, however they were handed in. */
const oldestFirst = <Item>(files: readonly Returned<Item>[]): readonly Returned<Item>[] =>
  [...files].sort((a, b) => Date.parse(a.savedAt) - Date.parse(b.savedAt) || (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));

/** Keeps the newest file that a person saved from a page, oldest first. A page saves everything in it each time, so the same file twice counts once. */
export const newestOf = <Item>(files: readonly Returned<Item>[]): readonly Returned<Item>[] =>
  oldestFirst([...new Map(oldestFirst(files).map((file) => [JSON.stringify([file.by.id, file.page]), file])).values()]);
