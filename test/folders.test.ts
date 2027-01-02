/** Each folder is a small library of its own: one door, a README, and no way back. And nothing big is loaded before it is needed. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

import { describe, expect, it } from 'vitest';

import { importsIn, type Import } from '../scripts/imports.js';

const src = join(import.meta.dirname, '..', 'src');
/** What each folder may use. A folder may only use folders above it. */
const mayUse: Readonly<Record<string, readonly string[]>> = {
  wording: [],
  repeats: [],
  difference: [],
  chance: [],
  criteria: [],
  money: [],
  page: [],
  recording: [],
  honesty: [],
  running: [],
  oneTurn: [],
  expectation: ['wording'],
  strategy: ['expectation', 'recording'],
  mixUp: ['difference', 'recording'],
  judge: ['expectation', 'honesty', 'recording', 'strategy', 'wording'],
  change: ['judge'],
  numbers: ['chance', 'recording'],
  ownNumbers: ['chance', 'judge', 'strategy'],
  compare: ['chance', 'change', 'difference', 'expectation', 'judge', 'recording', 'repeats', 'strategy'],
  report: ['compare', 'difference', 'judge', 'mixUp', 'numbers', 'ownNumbers', 'strategy'],
  patterns: ['difference', 'recording', 'repeats', 'report', 'running'],
  aiJudge: ['criteria', 'judge', 'money', 'recording', 'running', 'strategy'],
  people: ['criteria', 'judge', 'page', 'recording', 'report', 'running', 'strategy'],
  collect: ['expectation', 'recording'],
  dashboard: ['change', 'judge', 'mixUp', 'numbers', 'page', 'people', 'report', 'strategy'],
  talk: ['money', 'oneTurn', 'recording', 'running'],
  table: ['chance', 'change', 'expectation', 'judge', 'mixUp', 'recording', 'report', 'running'],
  run: ['chance', 'expectation', 'mixUp', 'numbers', 'oneTurn', 'recording', 'report', 'running'],
  release: ['chance', 'compare', 'judge', 'mixUp', 'report', 'running'],
  facade: ['compare', 'expectation', 'judge', 'mixUp', 'numbers', 'ownNumbers', 'recording', 'report', 'running', 'strategy'],
};
const folders = readdirSync(src, { withFileTypes: true }).filter((one) => one.isDirectory()).map(({ name }) => name);
/** Every file of a folder, also those in folders inside it. */
const filesOf = (folder: string): string[] =>
  readdirSync(join(src, folder), { recursive: true, encoding: 'utf8' }).filter((name) => /\.(tsx?|css)$/.test(name) && !/\.(test\.tsx?|d\.ts)$/.test(name)).map((name) => join(src, folder, name));

const importsOf = (path: string): readonly Import[] => (path.endsWith('.css') ? [] : importsIn(path, readFileSync(path, 'utf8')));
const isOwn = ({ from }: Import): boolean => from.startsWith('.');
const target = (path: string, { from }: Import): string => join(dirname(path), from);
const folderOf = (path: string): string => relative(src, path).split(sep)[0]!;

const [atOnce, later, types] = [{ typesOnly: false, later: false }, { typesOnly: false, later: true }, { typesOnly: true, later: false }];
it.each([
  [`import { a } from './a.js';`, atOnce],
  [`import {\n  a,\n} from './a.js';`, atOnce],
  [`import './a.js';`, atOnce],
  [`export { a } from './a.js';`, atOnce],
  // This one still loads the file, because only the name in it is a type.
  [`import { type A } from './a.js';`, atOnce],
  [`import type { A } from './a.js';`, types],
  [`type A = import('./a.js').A;`, types],
  [`const a = async () => import('./a.js');`, later],
  ['const a = async () => import(`./a.js`);', later],
  [`const a = async () => import(/* why */ './a.js');`, later],
])('reads %s', (code, how) => expect(importsIn('file.ts', code)).toEqual([{ from: './a.js', ...how }]));
it('reads two on one line, and does not trust a name that is worked out', () => {
  expect(importsIn('file.ts', `import './a.js'; import './b.js';`).map(({ from }) => from)).toEqual(['./a.js', './b.js']);
  expect(importsIn('file.ts', 'const a = async (b) => import(`./${b}.js`);')).toEqual([{ from: 'a name that is worked out', ...later }]);
});
it('reads a file as what it is, because a line of a `.ts` file can mean something else in a `.tsx` file', () => {
  const code = `const same = <One>(one: One): One => one;\nconst a = async () => import('./a.js');`;
  expect(importsIn('file.ts', code)).toEqual([{ from: './a.js', ...later }]);
  expect(() => importsIn('file.tsx', code)).toThrow('file.tsx cannot be read');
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

it('only a few folders use another library, and each only its own', () => {
  const used = folders.sort().flatMap((folder) => {
    const names = filesOf(folder).flatMap((path) => importsOf(path).filter((one) => !isOwn(one) && !one.from.startsWith('node:')).map(({ from }) => from.split('/')[0]!));
    return names.length === 0 ? [] : [[folder, ...[...new Set(names)].sort()]];
  });
  expect(used).toEqual([
    // Only these know AgentFootprint. The rest reads files and nothing else.
    ['aiJudge', 'agentfootprint', 'footprintjs'],
    ['compare', 'footprintjs'],
    ['dashboard', 'react', 'react-dom', 'vizfootprint'],
    ['honesty', 'agentfootprint'],
    ['judge', 'footprintjs'],
    ['money', 'agentfootprint'],
    // It lets your agent answer, and records what it does.
    ['oneTurn', 'agentfootprint'],
    ['patterns', 'footprintjs'],
    ['people', 'footprintjs', 'react', 'react-dom'],
    ['release', 'footprintjs'],
    ['run', 'footprintjs'],
    ['running', 'footprintjs'],
    ['table', 'footprintjs'],
    ['talk', 'agentfootprint', 'footprintjs'],
  ]);
});

it.each<[string, ...string[]]>([['aiJudge'], ['talk'], ['run'], ['oneTurn', 'run', 'talk']])('nobody gets %s without asking at its own door, because it can spend money', (paid, ...may) => {
  const others = [join(src, 'index.ts'), ...folders.filter((folder) => folder !== paid && !may.includes(folder)).flatMap(filesOf)];
  expect(others.filter((path) => importsOf(path).some((one) => isOwn(one) && folderOf(target(path, one)) === paid))).toEqual([]);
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
  it.each(['index.ts', 'dashboard/index.ts', 'aiJudge/index.ts', 'patterns/index.ts', 'people/index.ts', 'run/index.ts', 'talk/index.ts'])('%s', (door) => expect([...loadedWith(join(src, door))]).toEqual([]));
  it('and what is needed comes with the first run', () => {
    expect([...loadedWith(join(src, 'judge/index.ts'))]).toEqual(['footprintjs']);
    expect([...loadedWith(join(src, 'honesty/index.ts'))]).toEqual(['agentfootprint/observe']);
    expect([...loadedWith(join(src, 'aiJudge/asking.ts'))].sort()).toEqual(['agentfootprint/providers', 'footprintjs']);
  });
});
