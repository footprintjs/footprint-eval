import { createHash, randomUUID } from 'node:crypto';
import { accessSync, constants, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import type { Opinion } from '../strategy/index.js';
import { opinionIn, parsed } from './reply.js';

/** What the judge is asked, and which judge. When one of these changes, it is another question, and it is asked again. */
export interface Asked {
  readonly provider: string;
  readonly model: string;
  readonly instructions: string;
  readonly message: string;
}

/** One name for one question to one model. Another model, instruction or answer gets another name. */
export const nameOf = ({ provider, model, instructions, message }: Asked): string => createHash('sha256').update(JSON.stringify([provider, model, instructions, message])).digest('hex');

/** For the person who opens the file. */
export interface About {
  readonly column: string;
  readonly question: string;
  readonly answer: string;
}

export interface Shelf {
  readonly find: (asked: Asked) => Opinion | undefined;
  readonly keep: (asked: Asked, opinion: Opinion, about: About & { readonly dollars: number | string }) => void;
}

/** The saved verdicts, one file each, so that a person can read them. The folder is made and tried right away: if it takes no files, nothing has been paid yet. */
export function shelfIn(folder: string): Shelf {
  // The whole path, because a program may move to another folder before the first verdict.
  const root = resolve(folder);
  mkdirSync(root, { recursive: true });
  accessSync(root, constants.W_OK | constants.X_OK);
  const fileOf = (asked: Asked): string => join(root, `${nameOf(asked)}.json`);
  return {
    find: (asked) => {
      const file = fileOf(asked);
      if (!existsSync(file)) return undefined;
      const opinion = opinionIn(parsed(readFileSync(file, 'utf8')));
      if (opinion === undefined) throw new Error(`the saved verdict ${file} cannot be read. Delete it, and it is asked and paid for again`);
      return opinion;
    },
    keep: (asked, opinion, about) => {
      const file = fileOf(asked);
      // Written beside it first, so that a program that is stopped leaves no half verdict.
      const draft = `${file}.${randomUUID()}.tmp`;
      writeFileSync(draft, `${JSON.stringify({ ...about, ...opinion, ...asked, at: new Date().toISOString() }, null, 2)}\n`);
      renameSync(draft, file);
    },
  };
}
