import type { Expectation, WantedCall } from './types.js';

/** A call of a tool that worked: which one, and what the model asked it for. */
export interface Call {
  readonly tool: string;
  readonly input?: unknown;
}

/** `yes`: the input fits. `other`: it does not. `not known`: the recording hides the part that would decide it. */
export type Fit = 'yes' | 'other' | 'not known';

const isBag = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);
/** AgentFootprint hides names as well as values, so an input can read {"[REDACTED]":"[REDACTED]"}. */
const isMasked = (value: unknown): boolean => typeof value === 'string' && value.includes('[REDACTED]');
const allOf = (fits: readonly Fit[]): Fit => (fits.includes('other') ? 'other' : fits.includes('not known') ? 'not known' : 'yes');
const oneOf = (fits: readonly Fit[]): Fit => (fits.includes('yes') ? 'yes' : fits.includes('not known') ? 'not known' : 'other');

/** Is everything that is wanted in what was given? Inside an object only the named parts count. A list has to be the same list. */
export function fitOf(wanted: unknown, given: unknown): Fit {
  if (isMasked(given)) return 'not known';
  if (Array.isArray(wanted)) return Array.isArray(given) && given.length === wanted.length ? allOf(wanted.map((one, at) => fitOf(one, given[at]))) : 'other';
  if (isBag(wanted) && isBag(given)) return allOf(Object.entries(wanted).map(([name, one]) => (Object.hasOwn(given, name) ? fitOf(one, given[name]) : Object.keys(given).some(isMasked) ? 'not known' : 'other')));
  return wanted === given ? 'yes' : 'other';
}

/** How the calls of one tool fit. One call with the right input is enough, whatever else the tool was asked. */
const fitOfTool = ({ tool, input }: WantedCall, calls: readonly Call[]): Fit =>
  oneOf(calls.filter((call) => call.tool === tool).map((call) => (call.input === undefined ? 'not known' : fitOf(input, call.input))));

const isWithInput = (use: string | WantedCall): use is WantedCall => typeof use !== 'string';
const shown = (value: unknown): string => JSON.stringify(value);

/** Did every tool run with the input that the case names? Undefined when it names none. */
export function inputFit({ uses = [] }: Expectation, calls: readonly Call[]): { readonly fit: Fit; readonly why: string } | undefined {
  const checked = uses.filter(isWithInput).map((use) => ({ use, fit: fitOfTool(use, calls) }));
  if (checked.length === 0) return undefined;
  const fit = allOf(checked.map((one) => one.fit));
  const why = checked.filter((one) => one.fit === fit).map(({ use }) => {
    if (fit === 'not known') return `the recording hides with which input ${use.tool} ran`;
    const got = [...new Set(calls.filter(({ tool }) => tool === use.tool).map(({ input }) => shown(input)))];
    return `${use.tool} ran with ${got.slice(0, 3).join(' and ')}${got.length > 3 ? ` and ${String(got.length - 3)} more` : ''}, and not with ${shown(use.input)}`;
  });
  return { fit, why: why.join(', and ') };
}
