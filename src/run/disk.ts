import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

import { InvalidRunError } from './error.js';

/** The short name that Node gives to what went wrong, such as `ENOENT`. */
export const codeOf = (error: unknown): unknown => (error as { readonly code?: unknown } | null)?.code;

export interface Names {
  readonly files: readonly string[];
  readonly folders: readonly string[];
}

/** Is there anything under this name? */
export const isThere = (path: string): Promise<boolean> => stat(path).then(() => true, () => false);

/** What stands in a folder, without hidden names, such as those that a computer puts there itself. A link to a folder is a folder. Nothing when there is no such folder. */
export async function namesIn(folder: string): Promise<Names> {
  try {
    const all = (await readdir(folder, { withFileTypes: true })).filter(({ name }) => !name.startsWith('.'));
    const isFolder = await Promise.all(all.map((one) => one.isDirectory() || (one.isSymbolicLink() && stat(join(folder, one.name)).then((to) => to.isDirectory(), () => false))));
    const names = (some: boolean): readonly string[] => all.filter((_, at) => isFolder[at] === some).map(({ name }) => name);
    return { files: names(false), folders: names(true) };
  } catch (error) {
    if (codeOf(error) === 'ENOENT') return { files: [], folders: [] };
    if (codeOf(error) === 'ENOTDIR') throw new InvalidRunError(`${folder} is a file, and a folder is needed`);
    throw error;
  }
}

/** Reads a file that this library wrote. Nothing when it is not there. */
export async function readJson(path: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if (codeOf(error) === 'ENOENT') return undefined;
    throw error;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new InvalidRunError(`${path} is damaged. Take it out of the folder, and that run is made again`);
  }
}

/** The name of a file while it is written: hidden, so nobody takes it for a run, and another one each time, so two programs never write into one. */
export const unfinishedName = (path: string): string => join(dirname(path), `.${basename(path)}.${randomUUID()}`);

/** Writes a file whole or not at all: a program that is stopped in the middle leaves no half file under its name, and only a hidden one beside it. */
export async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const unfinished = unfinishedName(path);
  try {
    await writeFile(unfinished, JSON.stringify(value));
    await rename(unfinished, path);
  } catch (error) {
    await rm(unfinished, { force: true });
    throw error;
  }
}
