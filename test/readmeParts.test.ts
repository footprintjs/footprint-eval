/** The parts that turn code into a README, each on its own. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { flowChart } from 'footprintjs';
import { afterEach, describe, expect, it } from 'vitest';

import { commentOn, firstSentence, offersIn, passedOn } from '../scripts/exports.js';
import { foldersIn, type Folder } from '../scripts/folders.js';
import { readmeOf, withTable } from '../scripts/readme.js';
import { sourceOf } from '../scripts/source.js';

describe('sourceOf', () => {
  it('reads a line as its kind of file means it, and says so when it cannot', () => {
    const code = 'const same = <One>(one: One): One => one;';
    expect(sourceOf('a.ts', code).statements).toHaveLength(1);
    expect(() => sourceOf('a.tsx', code)).toThrow('a.tsx cannot be read');
  });
});

describe('offersIn', () => {
  it('finds everything a file exports, with the comment right above it, and nothing else', () => {
    const code = `/** The file. */\nimport './b.js';\n\n/** Counts. */\nexport const count = 1;\nexport function silent() {}\n/** Fails. */\nexport class Wrong extends Error {}\n/** A shape. */\nexport interface Shape {}\nexport type Name = string;\n/** Own. */\nconst own = 2;`;
    expect(offersIn('a.ts', code)).toEqual([
      { name: 'count', says: 'Counts.', isType: false },
      { name: 'silent', says: '', isType: false },
      { name: 'Wrong', says: 'Fails.', isType: false },
      { name: 'Shape', says: 'A shape.', isType: true },
      { name: 'Name', says: '', isType: true },
    ]);
  });
});

it.each(['export default 1;', 'export default function () {}', 'export default class A {}'])('offersIn refuses an export without a name of its own: %s', (code) => expect(() => offersIn('a.ts', code)).toThrow('needs a name of its own'));

describe('passedOn', () => {
  it('finds what a door passes on, and from where', () => expect(passedOn('index.ts', `export { a, type B } from './a.js';\nexport type { C } from './c.js';`)).toEqual([{ name: 'a', from: './a.js' }, { name: 'B', from: './a.js' }, { name: 'C', from: './c.js' }]));
  it.each([`export * from './a.js';`, `export { a as b } from './a.js';`, 'const a = 1;\nexport { a };'])('refuses what would go missing: %s', (code) => expect(() => passedOn('index.ts', code)).toThrow('say where it is declared what a file exports'));
});

describe('commentOn', () => {
  it('takes the comment a file starts with, with its paragraphs', () => expect(commentOn('/**\n * One.\n * Two.\n *\n * Three.\n */\nexport {};')).toBe('One.\nTwo.\n\nThree.'));
  it('is empty without one, also when another comment comes later', () => expect(commentOn('export {};\n/** Later. */')).toBe(''));
});

it.each([
  ['One. Two.', 'One.'],
  ['Is it? Yes.', 'Is it?'],
  ['Reads `a.ts` first. Then more.', 'Reads `a.ts` first.'],
  ['Over\ntwo lines. More.', 'Over two lines.'],
  ['No end', 'No end'],
])('firstSentence of %j', (text, first) => expect(firstSentence(text)).toBe(first));

describe('foldersIn', () => {
  let src = '';
  const write = (files: Readonly<Record<string, string>>): void => {
    src = mkdtempSync(join(tmpdir(), 'folders-'));
    for (const [name, code] of Object.entries(files)) {
      mkdirSync(dirname(join(src, name)), { recursive: true });
      writeFileSync(join(src, name), code);
    }
  };
  afterEach(() => rmSync(src, { recursive: true }));

  it('reads what every folder says, offers, keeps inside and uses, and skips tests and hidden folders', () => {
    write({
      'b/index.ts': `/** Does b. */\nexport { b } from './deep/b.js';\n/** Here. */\nexport const here = 1;`,
      'b/deep/b.ts': `import { a } from '../../a/index.js';\n/** Is b. */\nexport const b = a;\n/** Helps. */\nexport const help = 1;`,
      'b/start.ts': `/** Starts. Now. */\nimport './deep/b.js';`,
      'b/b.test.ts': `import '../c/index.js';\nexport const test = 1;`,
      'a/index.ts': `/** Does a. */\nexport { a } from './a.js';`,
      'a/a.ts': 'export const a = 1;',
      '.tool/note.txt': '',
      'index.ts': '',
    });
    expect(foldersIn(src)).toEqual([
      { name: 'a', says: 'Does a.', offers: [{ name: 'a', says: '', isType: false, file: 'a.ts' }], inside: [], uses: [] },
      { name: 'b', says: 'Does b.', offers: [{ name: 'b', says: 'Is b.', isType: false, file: 'deep/b.ts' }, { name: 'here', says: 'Here.', isType: false, file: 'index.ts' }], inside: [{ name: 'help', says: 'Helps.', isType: false, file: 'deep/b.ts' }, { name: 'start.ts', says: 'Starts. Now.', isType: false, file: 'start.ts' }], uses: ['a'] },
    ]);
  });
  it('says of a thing that a door passes on from another folder what that folder says, and where it stands', () => {
    write({ 'a/index.ts': `/** Does a. */\nexport { a } from './a.js';`, 'a/a.ts': '/** Is a. */\nexport const a = 1;', 'b/index.ts': `/** Does b. */\nexport { a } from '../a/index.js';` });
    expect(foldersIn(src)[1]).toEqual({ name: 'b', says: 'Does b.', offers: [{ name: 'a', says: 'Is a.', isType: false, file: '../a/a.ts' }], inside: [], uses: ['a'] });
    rmSync(src, { recursive: true });
    write({ 'a/index.ts': '', 'b/index.ts': `export { gone } from '../a/index.js';` });
    expect(() => foldersIn(src)).toThrow('b/index.ts passes on "gone", which ../a/index.js does not declare');
  });
  it('refuses a folder without a door, and a door that passes on what is not there', () => {
    write({ 'a/a.ts': '' });
    expect(() => foldersIn(src)).toThrow('a has no door');
    rmSync(src, { recursive: true });
    write({ 'a/index.ts': `export { gone } from './a.js';`, 'a/a.ts': 'export const other = 1;' });
    expect(() => foldersIn(src)).toThrow('a/index.ts passes on "gone", which ./a.js does not declare');
    rmSync(src, { recursive: true });
    write({ 'a/index.ts': `export { a } from './a.js';`, 'a/a.ts': 'export const a = 1;', 'a/side.ts': `export { a } from './a.js';` });
    expect(() => foldersIn(src)).toThrow('a/side.ts: only the door passes on what another file declares');
  });
});

describe('a README', () => {
  const part = (name: string, says = 'Does it. In detail.', isType = false) => ({ name, says, isType, file: `${name}.ts` });
  const folder = (name: string, more: Partial<Folder> = {}): Folder => ({ name, says: 'Is for this. And that.', offers: [], inside: [], uses: [], ...more });
  const b = folder('b', { offers: [part('go'), part('Shape', '', true)], inside: [part('help'), { ...part('start.ts'), file: 'start.ts' }, part('Hidden', '', true)], uses: ['a'] });
  it('says what a folder is for, who uses it, what it offers and what works inside', () => {
    expect(readmeOf(b, [folder('a'), b, folder('c', { uses: ['b'] })])).toBe(`<!-- Made from the code by \`npm run readmes\`. Change the code, and not this file. -->

# b

Is for this. And that.

Uses [\`a\`](../a). Used by [\`c\`](../c).

## What it offers

- **\`go\`** ([go.ts](go.ts)): Does it.

Types: [\`Shape\`](Shape.ts)

## What works inside

- **\`help\`** ([help.ts](help.ts)): Does it.
- **[start.ts](start.ts)**: Does it.

Types: [\`Hidden\`](Hidden.ts)
`);
  });
  it('shows the steps when the folder is a flowchart, and says when it uses nothing', () => {
    const text = readmeOf(folder('a'), [folder('a')], { 'One look': flowChart('First', () => undefined, 'first', { description: 'Says why' }).build() });
    expect(text).toContain('Uses no other folder.\n\n## Its steps\n\n### One look\n\n```mermaid\n');
    expect(text).not.toContain('## What');
  });
  it('puts the table of folders into its own place in the guide, and nowhere else', () => {
    const [start, end] = ['<!-- Folders: made from the code by `npm run readmes`. -->', '<!-- Until here. -->'];
    const made = withTable(`Before.\n\n${start}\n\nold\n\n${end}\n\nAfter.\n`, [folder('a')]);
    expect(made).toBe(`Before.\n\n${start}\n\n| Folder | One job |\n|---|---|\n| [\`a\`](src/a) | Is for this. |\n\n${end}\n\nAfter.\n`);
    expect(withTable(made, [folder('a')])).toBe(made);
    expect(() => withTable('Before.', [])).toThrow('has lost the place');
  });
});
