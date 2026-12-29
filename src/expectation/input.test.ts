import { describe, expect, it } from 'vitest';

import { admitCases, InvalidCaseError } from './admit.js';
import { fitOf, inputFit } from './input.js';

const east = { tool: 'read_site', input: { site: 'East' } };
const uses = [{ tool: 'read_site', input: { site: 'East' } }];

describe('one input against another', () => {
  it.each([
    [{ site: 'East' }, { site: 'East', page: 2 }, 'yes'],
    [{ site: 'East' }, { site: 'North' }, 'other'],
    [{ site: 'East' }, { site: 'east' }, 'other'],
    [{ site: 'East' }, { page: 2 }, 'other'],
    [{ page: 2 }, { page: '2' }, 'other'],
    [{ where: { site: 'East' } }, { where: { site: 'East', deep: true } }, 'yes'],
    [{ where: { site: 'East' } }, { where: 'East' }, 'other'],
    [{ sites: ['East', 'West'] }, { sites: ['East', 'West'] }, 'yes'],
    [{ sites: ['East'] }, { sites: ['East', 'West'] }, 'other'],
    [{ sites: ['East'] }, { sites: 'East' }, 'other'],
    // A word is no list of its letters.
    [{ sites: ['E'] }, { sites: 'E' }, 'other'],
    [{ until: null }, { until: null }, 'yes'],
    [{ where: {} }, { where: {} }, 'yes'],
    [{ where: {} }, { where: { site: 'North' } }, 'other'],
    [{ sites: [{}] }, { sites: [{ site: 'North' }] }, 'other'],
    [{ sites: [{ site: 'East' }] }, { sites: [{ site: 'East', deep: true }] }, 'yes'],
    [{ site: 'East' }, '[REDACTED]', 'not known'],
    [{ site: 'East 5' }, { site: 'East [REDACTED]' }, 'not known'],
    [{ site: 'East' }, { site: '[REDACTED]' }, 'not known'],
    [{ site: 'East' }, { site: 'East', key: '[REDACTED]' }, 'yes'],
    [{ site: 'East' }, { '[REDACTED]': '[REDACTED]' }, 'not known'],
    [{ site: 'East' }, { 'site': 'North', '[REDACTED]': 'x' }, 'other'],
    [{ sites: ['East'] }, { sites: ['[REDACTED]'] }, 'not known'],
    [{ toString: 'x' }, {}, 'other'],
    [{ toString: 'x' }, { '[REDACTED]': '[REDACTED]' }, 'not known'],
    [{ site: 'East' }, null, 'other'],
    // One part is surely another one, so what is hidden cannot save it.
    [{ site: 'East', page: 1 }, { site: '[REDACTED]', page: 2 }, 'other'],
  ])('%j and %j: %s', (wanted, given, fit) => expect(fitOf(wanted, given)).toBe(fit));
});

describe('all calls of a run', () => {
  it('says nothing when the case names no input', () => {
    expect(inputFit({ says: ['x'] }, [east])).toBeUndefined();
    expect(inputFit({ uses: ['read_site'] }, [east])).toBeUndefined();
  });
  it('is content with one call that fits, whatever else was asked', () => expect(inputFit({ uses }, [{ tool: 'read_site', input: { site: 'North' } }, east])).toMatchObject({ fit: 'yes' }));
  it('is content with it also beside a call of which nobody knows the input, in any order', () => {
    const calls = [east, { tool: 'read_site', input: undefined }, { tool: 'read_site', input: 'East', changed: ['site'] }];
    for (const all of [calls, [...calls].reverse()]) expect(inputFit({ uses }, all)).toEqual({ fit: 'yes', why: '' });
  });
  it('names both inputs when none fits, and not a long list', () => {
    const calls = ['A', 'B', 'B', 'C', 'D', 'E'].map((site) => ({ tool: 'read_site', input: { site } }));
    expect(inputFit({ uses }, calls)).toEqual({ fit: 'other', why: 'read_site worked with {"site":"A"} and {"site":"B"} and {"site":"C"} and 2 more, and not with {"site":"East"}' });
  });
  it('does not take the input of another tool', () => expect(inputFit({ uses }, [{ tool: 'other', input: { site: 'East' } }, { tool: 'read_site', input: { site: 'North' } }])).toMatchObject({ fit: 'other' }));
  it('says that it cannot know when the recording hides it, or does not hold it', () => {
    for (const input of ['[REDACTED]', undefined]) expect(inputFit({ uses }, [{ tool: 'read_site', input: { site: 'North' } }, { tool: 'read_site', input }])).toEqual({ fit: 'not known', why: 'footprint-eval does not know with which input read_site ran' });
  });
  it('needs every tool that is named, and tells of the worst', () => {
    const both = [...uses, { tool: 'add', input: { a: 1 } }];
    expect(inputFit({ uses: both }, [east, { tool: 'add', input: { a: 1, b: 2 } }])).toMatchObject({ fit: 'yes' });
    expect(inputFit({ uses: both }, [{ tool: 'read_site', input: '[REDACTED]' }, { tool: 'add', input: { a: 2 } }])).toEqual({ fit: 'other', why: 'add worked with {"a":2}, and not with {"a":1}' });
  });
  it('cannot know a part that a rule changed or added, and knows the others', () => {
    const [notKnown, wantsPage] = [{ fit: 'not known', why: 'footprint-eval does not know with which input read_site ran' }, [{ tool: 'read_site', input: { page: 1 } }]];
    for (const input of [{ site: 'East' }, { site: 'North' }, {}, 'East']) expect(inputFit({ uses }, [{ tool: 'read_site', input, changed: ['site'] }])).toEqual(notKnown);
    expect(inputFit({ uses }, [{ ...east, changed: ['tenant'] }])).toMatchObject({ fit: 'yes' });
    expect(inputFit({ uses: wantsPage }, [{ tool: 'read_site', input: { site: 'East', page: 2 }, changed: ['site'] }])).toEqual({ fit: 'other', why: 'read_site worked with {"site":"(not known)","page":2}, and not with {"page":1}' });
  });
  it('shows only the beginning of a long input', () => {
    const { why } = inputFit({ uses: [{ tool: 'read_site', input: { site: 'x'.repeat(5_000) } }] }, [{ tool: 'read_site', input: { site: 'y'.repeat(5_000) } }])!;
    expect(why).toMatch(/^read_site worked with {"site":"y{190}…, and not with {"site":"x{190}…$/);
  });
});

it('an input that contains itself is refused as a case, and not with a crash', () => {
  const input: Record<string, unknown> = { site: 'East' };
  input['again'] = input;
  expect(() => admitCases([{ id: 'a', question: 'q', expect: { says: ['x'], uses: [{ tool: 'read_site', input }] } }])).toThrow(InvalidCaseError);
});
