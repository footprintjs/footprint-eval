import type { Expectation, WantedCall } from './types.js';

/** A call of a tool that worked: which one, and what the model asked it for. */
export interface Call {
  readonly tool: string;
  readonly input?: unknown;
  /** The names of the parts with which the tool ran otherwise than the model had asked. */
  readonly changed?: readonly string[];
}

/** `yes`: the input fits. `other`: it does not. `not known`: the part that would decide it is hidden, or was changed on the way. */
export type Fit = 'yes' | 'other' | 'not known';

const isBag = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);
/** AgentFootprint hides names as well as values, so an input can read {"[REDACTED]":"[REDACTED]"}. */
const isMasked = (value: unknown): boolean => typeof value === 'string' && value.includes('[REDACTED]');
const allOf = (fits: readonly Fit[]): Fit => (fits.includes('other') ? 'other' : fits.includes('not known') ? 'not known' : 'yes');
const oneOf = (fits: readonly Fit[]): Fit => (fits.includes('yes') ? 'yes' : fits.includes('not known') ? 'not known' : 'other');

/** Is everything that is wanted in what was given? Inside an object only the named parts count, and an empty one fits only an empty one. A list has to be as long, and every entry has to fit. */
export function fitOf(wanted: unknown, given: unknown): Fit {
  if (isMasked(given)) return 'not known';
  if (Array.isArray(wanted)) return Array.isArray(given) && given.length === wanted.length ? allOf(wanted.map((one, at) => fitOf(one, given[at]))) : 'other';
  if (isBag(wanted) && isBag(given) && Object.keys(wanted).length === 0) return Object.keys(given).length === 0 ? 'yes' : 'other';
  if (isBag(wanted) && isBag(given)) return allOf(Object.entries(wanted).map(([name, one]) => (Object.hasOwn(given, name) ? fitOf(one, given[name]) : Object.keys(given).some(isMasked) ? 'not known' : 'other')));
  return wanted === given ? 'yes' : 'other';
}

/** What the tool ran with, as far as the call says. A part that was changed on the way is masked, because the call does not say what it became. */
const ranWith = ({ input, changed = [] }: Call, mask = '[REDACTED]'): unknown => (isBag(input) ? { ...input, ...Object.fromEntries(changed.map((name) => [name, mask])) } : changed.length > 0 ? undefined : input);

/** How the calls of one tool fit. One call with the right input is enough, whatever else the tool was asked. */
const fitOfTool = ({ tool, input }: WantedCall, calls: readonly Call[]): Fit =>
  oneOf(calls.filter((call) => call.tool === tool).map((call) => ranWith(call)).map((given) => (given === undefined ? 'not known' : fitOf(input, given))));

const isWithInput = (use: string | WantedCall): use is WantedCall => typeof use !== 'string';
/** An input can be as long as a book. */
const start = (text: string): string => (text.length > 200 ? `${text.slice(0, 199)}…` : text);

/** Did every tool work with the input that the case names? Undefined when it names none. */
export function inputFit({ uses = [] }: Expectation, calls: readonly Call[]): { readonly fit: Fit; readonly why: string } | undefined {
  const checked = uses.filter(isWithInput).map((use) => ({ use, fit: fitOfTool(use, calls) }));
  if (checked.length === 0) return undefined;
  const fit = allOf(checked.map((one) => one.fit));
  // Beside a call that fits, another one can have an input that nobody knows. There is nothing to explain then.
  if (fit === 'yes') return { fit, why: '' };
  const why = checked.filter((one) => one.fit === fit).map(({ use }) => {
    if (fit === 'not known') return `footprint-eval does not know with which input ${use.tool} ran`;
    // Only calls that worked are here. It may have been asked with the right input too, and have failed.
    const got = [...new Set(calls.filter(({ tool }) => tool === use.tool).map((call) => JSON.stringify(ranWith(call, '(not known)'))))];
    return `${use.tool} worked with ${got.slice(0, 3).map(start).join(' and ')}${got.length > 3 ? ` and ${String(got.length - 3)} more` : ''}, and not with ${start(JSON.stringify(use.input))}`;
  });
  return { fit, why: why.join(', and ') };
}
