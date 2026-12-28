/** What the code itself says about the folders of `src`. */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

import { commentOn, offersIn, passedOn, type Offer } from './exports.js';
import { importsIn } from './imports.js';

export interface Part extends Offer {
  /** The file it stands in, seen from its folder. */
  readonly file: string;
}

export interface Folder {
  readonly name: string;
  /** The comment at the top of its door. */
  readonly says: string;
  /** What other folders and people get from it. */
  readonly offers: readonly Part[];
  /** What only its own files use. A file that exports nothing stands here under its own name. */
  readonly inside: readonly Part[];
  /** The folders it uses. */
  readonly uses: readonly string[];
}

const isCode = (name: string): boolean => /\.tsx?$/.test(name) && !/\.(test\.tsx?|d\.ts)$/.test(name);

function folderAt(src: string, name: string): Folder {
  const files = readdirSync(join(src, name), { recursive: true, encoding: 'utf8' }).filter(isCode).sort().map((file) => ({ file: file.split(sep).join('/'), code: readFileSync(join(src, name, file), 'utf8') }));
  const door = files.find(({ file }) => file === 'index.ts');
  if (door === undefined) throw new Error(`${name} has no door: index.ts is missing`);
  const parts = files.flatMap(({ file, code }): readonly Part[] => {
    if (file !== door.file && passedOn(file, code).length > 0) throw new Error(`${name}/${file}: only the door passes on what another file declares`);
    const own = offersIn(file, code).map((one) => ({ ...one, file }));
    return own.length > 0 || file === door.file ? own : [{ name: file, says: commentOn(code), isType: false, file }];
  });
  const offers = passedOn(door.file, door.code).map(({ name: one, from }) => {
    // A door may also pass on what another folder offers at its own door.
    const other = /^\.\.\/([^/]+)\/index\.js$/.exec(from)?.[1];
    const lent = other === undefined ? undefined : folderAt(src, other).offers.find((part) => part.name === one);
    if (lent !== undefined) return { ...lent, file: `../${other!}/${lent.file}` };
    const found = parts.find((part) => part.name === one && `./${part.file.replace(/\.tsx?$/, '.js')}` === from);
    if (found === undefined) throw new Error(`${name}/index.ts passes on "${one}", which ${from} does not declare`);
    return found;
  });
  const uses = files.flatMap(({ file, code }) => importsIn(file, code).filter(({ from }) => from.startsWith('.')).map(({ from }) => relative(src, join(src, name, dirname(file), from)).split(sep)[0]!));
  return {
    name,
    says: commentOn(door.code),
    offers: [...offers, ...parts.filter(({ file }) => file === door.file)],
    inside: parts.filter((part) => !offers.includes(part) && part.file !== door.file),
    uses: [...new Set(uses)].filter((one) => one !== name).sort(),
  };
}

/** Every folder of `src`, by name. A hidden one belongs to some tool, and not to the library. */
export const foldersIn = (src: string): readonly Folder[] =>
  readdirSync(src, { withFileTypes: true }).filter((one) => one.isDirectory() && !one.name.startsWith('.')).map(({ name }) => folderAt(src, name)).sort((a, b) => (a.name < b.name ? -1 : 1));
