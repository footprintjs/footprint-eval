/** Every README is made from the code, so none can go stale. What a sentence means is for people to check, and it stands right beside the code. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describeChart } from 'footprintjs';
import { describe, expect, it, vi } from 'vitest';

import { flowcharts } from '../scripts/flowcharts.js';
import { foldersIn } from '../scripts/folders.js';
import { readmeOf, withTable } from '../scripts/readme.js';

const home = join(import.meta.dirname, '..');
const src = join(home, 'src');
const folders = foldersIn(src);
const guide = readFileSync(join(home, 'README.md'), 'utf8');
const again = 'The code changed. Run: npm run readmes';

describe.each(folders.map((folder) => [folder.name, folder] as const))('%s', (name, folder) => {
  const readme = readFileSync(join(src, name, 'README.md'), 'utf8');
  it('has the README that its code makes now', () => expect(readme, again).toBe(readmeOf(folder, folders, flowcharts[name])));
  it('says what it is for, and what everything in it does', () => {
    expect(folder.says, `${name}/index.ts needs a comment at its top`).not.toBe('');
    // A type needs none, because the README only names it.
    expect([...folder.offers, ...folder.inside].filter(({ isType, says }) => !isType && says === '').map((one) => `${one.file}: ${one.name}`), 'These need a comment').toEqual([]);
  });
  it('has only drawings that GitHub can draw', () => {
    // `call --> read` is an error there, because `call` is a command. An id that starts with `step_` never is one.
    const drawings = [...readme.matchAll(/```mermaid\n([^]*?)```/g)].map(([, drawing = '']) => drawing.trim().split('\n'));
    expect(drawings).toHaveLength(Object.keys(flowcharts[name] ?? {}).length);
    for (const [first, ...lines] of drawings) {
      expect(first).toMatch(/^flowchart (TD|LR)$/);
      for (const line of lines) expect(line).toMatch(/^step_\w+(\["[^"]+"\]| --> step_\w+)$/);
    }
  });
});

describe('the flowcharts', () => {
  it.each(Object.values(flowcharts).flatMap((charts) => Object.entries(charts)))('say what every step does: %s', (_, chart) => {
    // An inner flowchart that is loaded later cannot carry words. It has a drawing of its own.
    expect(describeChart(chart).split('\n').filter((line) => line.endsWith('No description.') && !line.includes('`, lazy)'))).toEqual([]);
  });
  it('are all there', () => {
    const built = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
      .flatMap((name) => [...readFileSync(join(src, name), 'utf8').matchAll(/\bflowChart\w*\s*(<[^()]*>)?\(/g)].map(() => name.split(/[\\/]/)[0]!));
    expect(built.sort()).toEqual(Object.entries(flowcharts).flatMap(([folder, charts]) => Object.keys(charts).map(() => folder)).sort());
  });
});

describe('the guide', () => {
  it('has the table of folders that the code makes now', () => expect(guide, again).toBe(withTable(guide, folders)));
  it('shows what the examples really print', async () => {
    const shown = [...guide.matchAll(/```text\n([^]*?)\n```/g)].map(([, text = '']) => text);
    // Output that is not marked as text would be compared with nothing.
    expect([...guide.matchAll(/^```(\w*)$/gm)].filter((_, at) => at % 2 === 0).map(([, kind]) => kind)).not.toContain('');
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await Promise.all([import('../examples/patterns.js'), import('../examples/compare.js')]);
    // Alone, because its lines stand one below the other.
    await import('../examples/run.js');
    await import('../examples/table.js');
    await import('../examples/flowcharts.js');
    const printed = log.mock.calls.map(([text]) => String(text)).join('\n');
    log.mockRestore();
    expect(shown).toHaveLength(5);
    for (const text of shown) expect(printed).toContain(text);
    // Five whole examples run here. On a busy computer that takes longer than the usual 5 seconds.
  }, 60_000);
});
