import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { InvalidRunError } from './error.js';

const codeOf = (error: unknown): unknown => (error as { readonly code?: unknown } | null)?.code;

export interface Names {
  readonly files: readonly string[];
  readonly folders: readonly string[];
}

/** What stands in a folder, without the hidden names that a computer puts there itself. Nothing when there is no such folder. */
export async function namesIn(folder: string): Promise<Names> {
  try {
    const all = (await readdir(folder, { withFileTypes: true })).filter(({ name }) => !name.startsWith('.'));
    return { files: all.filter((one) => !one.isDirectory()).map(({ name }) => name), folders: all.filter((one) => one.isDirectory()).map(({ name }) => name) };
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

/** Writes a file whole or not at all: a program that is stopped in the middle leaves no half file under its name. */
export async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const unfinished = `${path}.unfinished`;
  await writeFile(unfinished, JSON.stringify(value));
  await rename(unfinished, path);
}
