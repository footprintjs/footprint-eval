import { describe, expect, it } from 'vitest';

import { stepsIn } from './index.js';

const namesIn = (drawing: unknown): readonly string[] => stepsIn(drawing).map(({ name }) => name);
describe('stepsIn', () => {
  it('names the steps in the order of the drawing: what lies inside a step comes before the next one', () =>
    expect(namesIn({ id: 'a', children: [{ id: 'b1' }, { id: 'b2', next: { id: 'b3' } }], next: { id: 'c', subflowStructure: { id: 'd', next: { name: 'e' } }, next: { id: 'f' } } })).toEqual(['a', 'b1', 'b2', 'b3', 'c', 'd', 'e', 'f']));
  it.each([undefined, null, 'x', []])('finds none in %j', (drawing) => expect(namesIn(drawing)).toEqual([]));
  it('takes a long flowchart', () => {
    let long: unknown;
    for (let i = 0; i < 50_000; i++) long = { id: 's', next: long };
    expect(namesIn(long)).toHaveLength(50_000);
    expect(namesIn({ id: 's', children: Array.from({ length: 300_000 }, () => ({ id: 'c' })) })).toHaveLength(300_001);
  });
  it('does not fall over a damaged name', () => expect(namesIn({ id: { toString: null }, name: 'a', next: { id: { toString: null }, next: { id: 7 } } })).toEqual(['a', 'a step without a name', 'a step without a name']));
  it('says in which step another one lies', () =>
    expect(stepsIn({ id: 'a', subflowStructure: { id: 'b', next: { id: 'c' }, children: [{ id: 'd' }] }, next: { id: 'e' } })).toEqual([{ name: 'a' }, { name: 'b', inside: 'a' }, { name: 'd', inside: 'a' }, { name: 'c', inside: 'a' }, { name: 'e' }]));
});
