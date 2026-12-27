/** Each folder is a small library of its own: one door, a README, and no way back. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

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
  expectation: ['wording'],
  strategy: ['expectation', 'recording'],
  judge: ['expectation', 'honesty', 'recording', 'strategy', 'wording'],
  compare: ['chance', 'difference', 'expectation', 'judge', 'patterns', 'recording', 'strategy'],
  report: ['compare', 'difference', 'judge', 'strategy'],
  dashboard: ['judge', 'report', 'strategy'],
  aiJudge: ['judge', 'strategy'],
  facade: ['compare', 'expectation', 'judge', 'recording', 'report', 'strategy'],
};
const folders = readdirSync(src, { withFileTypes: true }).filter((one) => one.isDirectory()).map(({ name }) => name);
const filesOf = (folder: string): string[] => readdirSync(join(src, folder)).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'));
const importsOf = (path: string): string[] => [...readFileSync(path, 'utf8').matchAll(/from '([^']+)'/g)].map((found) => found[1]!);

it('knows every folder', () => expect(folders.sort()).toEqual(Object.keys(mayUse).sort()));

describe.each(folders)('%s', (folder) => {
  it('has one door and a README', () => {
    expect(existsSync(join(src, folder, 'index.ts'))).toBe(true);
    expect(existsSync(join(src, folder, 'README.md'))).toBe(true);
  });
  it('uses other folders only through their door, and only those it may', () => {
    const outside = filesOf(folder).flatMap((file) => importsOf(join(src, folder, file))).filter((from) => from.startsWith('..'));
    for (const from of outside) expect(mayUse[folder]!.map((name) => `../${name}/index.js`)).toContain(from);
  });
  it('has small files', () => {
    for (const file of filesOf(folder)) expect(readFileSync(join(src, folder, file), 'utf8').split('\n').length).toBeLessThan(120);
  });
});

it('only honesty and the AI judge know AgentFootprint, so the rest reads files and nothing else', () => {
  const users = folders.filter((folder) => filesOf(folder).some((file) => importsOf(join(src, folder, file)).some((from) => from.startsWith('agentfootprint'))));
  expect(users.sort()).toEqual(['aiJudge', 'honesty']);
});

it('nobody gets the AI judge without asking at its own door, because it can spend money', () => {
  const doors = [join(src, 'index.ts'), ...folders.flatMap((folder) => filesOf(folder).map((file) => join(src, folder, file)))];
  const inside = join(src, 'aiJudge');
  expect(doors.filter((path) => !path.startsWith(inside) && importsOf(path).some((from) => from.includes('aiJudge')))).toEqual([]);
});
