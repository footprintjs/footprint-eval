/** Each folder is a small library of its own: one door, a README, and no way back. And nothing big is loaded before it is needed. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

import { describe, expect, it } from 'vitest';

const src = join(import.meta.dirname, '..', 'src');
/** What each folder may use. A folder may only use folders above it. */
const mayUse: Readonly<Record<string, readonly string[]>> = {
  wording: [],
  patterns: [],
  difference: [],
  chance: [],
  recording: [],
  honesty: [],
  running: [],
  expectation: ['wording'],
  strategy: ['expectation', 'recording'],
  judge: ['expectation', 'honesty', 'recording', 'strategy', 'wording'],
  compare: ['chance', 'difference', 'expectation', 'judge', 'patterns', 'recording', 'strategy'],
  report: ['compare', 'difference', 'judge', 'strategy'],
  dashboard: ['judge', 'report', 'strategy'],
  aiJudge: ['judge', 'running', 'strategy'],
  facade: ['compare', 'expectation', 'judge', 'recording', 'report', 'running', 'strategy'],
};
const folders = readdirSync(src, { withFileTypes: true }).filter((one) => one.isDirectory()).map(({ name }) => name);
/** Every file of a folder, also those in folders inside it. */
const filesOf = (folder: string): string[] =>
  readdirSync(join(src, folder), { recursive: true, encoding: 'utf8' }).filter((name) => /\.(tsx?|css)$/.test(name) && !/\.(test\.tsx?|d\.ts)$/.test(name)).map((name) => join(src, folder, name));

interface Import { readonly from: string; /** Only types, which are gone when the program runs. */ readonly typesOnly: boolean; /** Loaded when a step gets there, not together with the file. */ readonly later: boolean }
function importsIn(code: string): readonly Import[] {
  const atOnce = [...code.matchAll(/^(?:import|export)\s+(type\s)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)].map(([, type, from]) => ({ from: from!, typesOnly: type !== undefined, later: false }));
  const later = [...code.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map(([, from]) => ({ from: from!, typesOnly: false, later: true }));
  return [...atOnce, ...later];
}
const importsOf = (path: string): readonly Import[] => (path.endsWith('.css') ? [] : importsIn(readFileSync(path, 'utf8')));
const isOwn = ({ from }: Import): boolean => from.startsWith('.');
const target = (path: string, { from }: Import): string => join(dirname(path), from);
const folderOf = (path: string): string => relative(src, path).split(sep)[0]!;

it('reads every way to import something', () => {
  const code = `import { a } from './a.js';\nimport type { B } from './b.js';\nimport './c.css';\nexport { d } from './d.js';\nimport {\n  e,\n} from './e.js';\nconst f = async () => import('./f.js');\nimport { type G } from './g.js';`;
  expect(importsIn(code).map(({ from, typesOnly, later }) => [from.slice(2, 3), typesOnly, later])).toEqual([
    ['a', false, false], ['b', true, false], ['c', false, false], ['d', false, false], ['e', false, false], ['g', false, false], ['f', false, true],
  ]);
});
it('knows every folder', () => expect(folders.sort()).toEqual(Object.keys(mayUse).sort()));
it('has no way back: a folder uses only folders above it', () => {
  const order = Object.keys(mayUse);
  const back = Object.entries(mayUse).flatMap(([folder, used]) => used.filter((one) => !order.slice(0, order.indexOf(folder)).includes(one)).map((one) => `${folder} uses ${one}`));
  expect(back).toEqual([]);
});

describe.each(folders)('%s', (folder) => {
  it('has one door and a README', () => {
    expect(existsSync(join(src, folder, 'index.ts'))).toBe(true);
    expect(existsSync(join(src, folder, 'README.md'))).toBe(true);
  });
  it('uses other folders only through their door, and only those it may, also when it loads them later', () => {
    const doors = mayUse[folder]!.map((name) => join(src, name, 'index.js'));
    const outside = filesOf(folder).flatMap((path) => importsOf(path).filter(isOwn).map((one) => target(path, one))).filter((path) => folderOf(path) !== folder);
    for (const path of outside) expect(doors).toContain(path);
  });
  it('has small files', () => {
    expect(filesOf(folder).filter((path) => readFileSync(path, 'utf8').split('\n').length >= 120)).toEqual([]);
  });
});

it('only honesty and the AI judge know AgentFootprint, so the rest reads files and nothing else', () => {
  const users = folders.filter((folder) => filesOf(folder).some((path) => importsOf(path).some(({ from }) => from.startsWith('agentfootprint'))));
  expect(users.sort()).toEqual(['aiJudge', 'honesty']);
});

it('nobody gets the AI judge without asking at its own door, because it can spend money', () => {
  const others = [join(src, 'index.ts'), ...folders.filter((folder) => folder !== 'aiJudge').flatMap(filesOf)];
  expect(others.filter((path) => importsOf(path).some((one) => isOwn(one) && folderOf(target(path, one)) === 'aiJudge'))).toEqual([]);
});

describe('opening a door loads nothing big', () => {
  /** Every package that is loaded together with a file, by following its imports. Those for later and those of types do not count. */
  function loadedWith(path: string, seen = new Set<string>()): ReadonlySet<string> {
    for (const one of importsOf(path).filter(({ typesOnly, later }) => !typesOnly && !later)) {
      const next = isOwn(one) ? target(path, one).replace(/\.js$/, '.ts') : one.from;
      if (seen.has(next)) continue;
      seen.add(next);
      if (isOwn(one)) loadedWith(next, seen);
    }
    return new Set([...seen].filter((name) => !name.startsWith(src) && !name.startsWith('node:')));
  }
  it.each(['index.ts', 'dashboard/index.ts', 'aiJudge/index.ts'])('%s', (door) => expect([...loadedWith(join(src, door))]).toEqual([]));
  it('and what is needed comes with the first run', () => {
    expect([...loadedWith(join(src, 'judge/index.ts'))]).toEqual(['footprintjs']);
    expect([...loadedWith(join(src, 'honesty/index.ts'))]).toEqual(['agentfootprint/observe']);
    expect([...loadedWith(join(src, 'aiJudge/asking.ts'))].sort()).toEqual(['agentfootprint/providers', 'footprintjs']);
  });
});
