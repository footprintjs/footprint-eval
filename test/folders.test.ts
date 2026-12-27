/** Each folder is a small library of its own: one door, a README, and no way back. And nothing big is loaded before it is needed. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const src = join(import.meta.dirname, '..', 'src');
/** What each folder may use. A folder may only use folders above it. */
const mayUse: Readonly<Record<string, readonly string[]>> = {
  wording: [],
  repeats: [],
  difference: [],
  chance: [],
  recording: [],
  honesty: [],
  running: [],
  expectation: ['wording'],
  strategy: ['expectation', 'recording'],
  judge: ['expectation', 'honesty', 'recording', 'strategy', 'wording'],
  compare: ['chance', 'difference', 'expectation', 'judge', 'recording', 'repeats', 'strategy'],
  report: ['compare', 'difference', 'judge', 'strategy'],
  patterns: ['difference', 'recording', 'repeats', 'report', 'running'],
  dashboard: ['judge', 'report', 'strategy'],
  aiJudge: ['judge', 'running', 'strategy'],
  facade: ['compare', 'expectation', 'judge', 'recording', 'report', 'running', 'strategy'],
};
const folders = readdirSync(src, { withFileTypes: true }).filter((one) => one.isDirectory()).map(({ name }) => name);
/** Every file of a folder, also those in folders inside it. */
const filesOf = (folder: string): string[] =>
  readdirSync(join(src, folder), { recursive: true, encoding: 'utf8' }).filter((name) => /\.(tsx?|css)$/.test(name) && !/\.(test\.tsx?|d\.ts)$/.test(name)).map((name) => join(src, folder, name));

interface Import { readonly from: string; /** Only types, which are gone when the program runs. */ readonly typesOnly: boolean; /** Loaded when a step gets there, not together with the file. */ readonly later: boolean }
/** Read with TypeScript's own reader, so no way of writing an import gets past it. */
function importsIn(code: string): readonly Import[] {
  const found: Import[] = [];
  const add = (from: ts.Node | undefined, typesOnly: boolean, later: boolean): void => void found.push({ from: from !== undefined && ts.isStringLiteralLike(from) ? from.text : 'a name that is worked out', typesOnly, later });
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) add(node.moduleSpecifier, node.importClause?.isTypeOnly ?? false, false);
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier !== undefined) add(node.moduleSpecifier, node.isTypeOnly, false);
    else if (ts.isImportTypeNode(node)) add(ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined, true, false);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0], false, true);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('file.tsx', code, ts.ScriptTarget.Latest));
  return found;
}
const importsOf = (path: string): readonly Import[] => (path.endsWith('.css') ? [] : importsIn(readFileSync(path, 'utf8')));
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
])('reads %s', (code, how) => expect(importsIn(code)).toEqual([{ from: './a.js', ...how }]));
it('reads two on one line, and does not trust a name that is worked out', () => {
  expect(importsIn(`import './a.js'; import './b.js';`).map(({ from }) => from)).toEqual(['./a.js', './b.js']);
  expect(importsIn('const a = async (b) => import(`./${b}.js`);')).toEqual([{ from: 'a name that is worked out', ...later }]);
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
    // Only these two know AgentFootprint. The rest reads files and nothing else.
    ['aiJudge', 'agentfootprint', 'footprintjs'],
    ['compare', 'footprintjs'],
    ['dashboard', 'react', 'react-dom', 'vizfootprint'],
    ['honesty', 'agentfootprint'],
    ['judge', 'footprintjs'],
    ['patterns', 'footprintjs'],
    ['running', 'footprintjs'],
  ]);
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
  it.each(['index.ts', 'dashboard/index.ts', 'aiJudge/index.ts', 'patterns/index.ts'])('%s', (door) => expect([...loadedWith(join(src, door))]).toEqual([]));
  it('and what is needed comes with the first run', () => {
    expect([...loadedWith(join(src, 'judge/index.ts'))]).toEqual(['footprintjs']);
    expect([...loadedWith(join(src, 'honesty/index.ts'))]).toEqual(['agentfootprint/observe']);
    expect([...loadedWith(join(src, 'aiJudge/asking.ts'))].sort()).toEqual(['agentfootprint/providers', 'footprintjs']);
  });
});
