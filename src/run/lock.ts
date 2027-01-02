import { mkdir, rm, writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { join } from 'node:path';

import { isBag } from '../recording/index.js';
import { codeOf, readJson } from './disk.js';
import { InvalidRunError } from './error.js';

/** The mark of whoever makes runs in a folder. Hidden, so that it is not taken for a file of somebody else. */
export const MARK = '.in-use.json';

/** Does the program that left this mark still run? When nobody can tell, as on another computer, it counts as running. */
function mayStillRun(mark: unknown): boolean {
  if (!isBag(mark) || mark['computer'] !== hostname()) return true;
  const pid = mark['pid'];
  if (!Number.isInteger(pid) || (pid as number) < 1) return true;
  try {
    return process.kill(pid as number, 0); // 0 stops nothing. It only asks.
  } catch (error) {
    return codeOf(error) !== 'ESRCH';
  }
}

/** Leaves a mark, unless one is there. */
async function leave(path: string): Promise<boolean> {
  try {
    await writeFile(path, JSON.stringify({ pid: process.pid, computer: hostname() }), { flag: 'wx' });
    return true;
  } catch (error) {
    if (codeOf(error) !== 'EEXIST') throw error;
    return false;
  }
}

/** Takes away the mark of a program that was killed. Only one at a time may do that, or the second would take away the new mark of the first. */
async function clearDead(path: string): Promise<void> {
  const clearing = `${path}.clearing`;
  if (!(await leave(clearing))) return;
  try {
    if (!mayStillRun(await readJson(path).catch(() => undefined))) await rm(path, { force: true });
  } finally {
    await rm(clearing, { force: true });
  }
}

/**
 * Keeps a folder for this call alone, until what it gives back is called. Two at once would pay for the same runs twice.
 * A program that was killed leaves its mark behind. That stops nobody on the same computer, unless its number belongs to another program by now.
 */
export async function holdFolder(folder: string): Promise<() => Promise<void>> {
  const path = join(folder, MARK);
  await mkdir(folder, { recursive: true });
  let isMine = await leave(path);
  if (!isMine) {
    await clearDead(path);
    isMine = await leave(path);
  }
  if (!isMine) throw new InvalidRunError(`${folder} is in use: another program makes runs there, or another call in this one. Start again when it is done. If there is none, delete ${path}`);
  return () => rm(path, { force: true });
}
