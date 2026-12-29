import type { Measure, NumberChange, Numbers } from '../numbers/index.js';
import { countOf } from './lines.js';

/** A number with three digits that count: `1.93`, `0.000267`. */
export const digitsOf = (value: number, digits = 3): string => value.toLocaleString('en-US', { maximumSignificantDigits: digits });

/** How many digits it takes until two numbers read differently, at least three. */
export function digitsApart(a: number, b: number): number {
  const enough = Array.from({ length: 12 }, (_, at) => at + 3).find((digits) => digitsOf(a, digits) !== digitsOf(b, digits));
  return enough ?? 3;
}

/** What stands in front of, or behind, a number of each kind. */
const names: Readonly<Record<Measure, { readonly name: string; readonly unit: string; readonly more: string; readonly less: string }>> = {
  seconds: { name: 'time', unit: ' s', more: 'slower', less: 'faster' },
  modelCalls: { name: 'model calls', unit: '', more: 'more model calls', less: 'fewer model calls' },
  toolCalls: { name: 'tool calls', unit: '', more: 'more tool calls', less: 'fewer tool calls' },
  tokens: { name: 'tokens', unit: '', more: 'more tokens', less: 'fewer tokens' },
  dollars: { name: 'cost', unit: ' dollars', more: 'more expensive', less: 'cheaper' },
};

/** The same with its unit: `1.93 s`, `0.000267 dollars`. */
export const amountOf = (what: Measure, value: number, digits = 3): string => `${digitsOf(value, digits)}${names[what].unit}`;

/**
 * `slower`, `cheaper` and so on, but only when luck would rarely make such a difference. Otherwise nothing, because a word would be too much.
 * When the numbers that stand beside it say the opposite, because one run hung, it also says in how many questions it is so.
 */
export function wordFor({ what, change, mayBeChance, questions, before, after }: NumberChange, [old, now]: readonly [number | undefined, number | undefined] = [before, after]): string | undefined {
  if ((change !== 'more' && change !== 'less') || mayBeChance) return undefined;
  const isBeside = old === undefined || now === undefined || (change === 'more' ? now > old : now < old);
  return isBeside || questions === undefined ? names[what][change] : `${names[what][change]} in ${String(questions.thisWay)} of ${countOf(questions.of, 'question')}`;
}

/** What is not known, and in how many runs. */
export const unknownLines = ({ notKnown }: Numbers): readonly string[] => notKnown.map(({ what, runs }) => `In ${countOf(runs, 'run')} ${what}`);

/** What one version took. Nothing when nobody asked for it. */
export function numberLines(numbers: Numbers | undefined, whose = ''): readonly string[] {
  if (numbers === undefined) return [];
  const { seconds, modelCalls, toolCalls, tokens, dollars } = numbers;
  const said = (what: Measure, value: number | undefined): string => (value === undefined ? `${names[what].name} not known` : what === 'seconds' || what === 'dollars' ? amountOf(what, value) : `${amountOf(what, value)} ${value === 1 ? names[what].name.replace(/s$/, '') : names[what].name}`);
  const time = seconds === undefined ? 'time not known' : `${amountOf('seconds', seconds.middle)} in the middle run of a question, and ${amountOf('seconds', seconds.slowest)} in the slowest run of all`;
  const money = dollars && (dollars.together === undefined ? 'cost not known' : `${dollars.perRun === undefined ? 'cost of a run not known' : `${said('dollars', dollars.perRun)} a run`}, ${dollars.isAll ? '' : 'at least '}${amountOf('dollars', dollars.together)} together`);
  return [
    [`What it took${whose === '' ? '' : `, ${whose} version`}: ${time}`, `On average ${said('modelCalls', modelCalls)}, ${said('toolCalls', toolCalls)}, ${said('tokens', tokens)}`, ...(money === undefined ? [] : [money.replace(/^c/, 'C')])].join('. '),
    ...unknownLines(numbers).map((line) => `- ${line}`),
  ];
}

/** What the new version takes more or less of, the clear differences first. */
export function shiftLines(changes: readonly NumberChange[] | undefined): readonly string[] {
  if (changes === undefined) return [];
  const amounts = ({ what, before, after }: NumberChange, digits = 3): string => `${amountOf(what, before!, digits)} before, ${amountOf(what, after!, digits)} now`;
  const line = (title: string, some: readonly string[]): readonly string[] => (some.length === 0 ? [] : [`${title}: ${some.join('; ')}`]);
  const clear = changes.flatMap((one) => (wordFor(one) === undefined ? [] : [`${wordFor(one)!} (${amounts(one, digitsApart(one.before!, one.after!))})`]));
  // Two numbers that read the same are no difference to a reader.
  const looksSame = ({ what, before, after, change, mayBeChance }: NumberChange): boolean => change === 'same' || (mayBeChance === true && amountOf(what, before!) === amountOf(what, after!));
  const lucky = changes.filter((one) => one.mayBeChance && !looksSame(one)).map((one) => `${names[one.what].name} (${amounts(one)})`);
  const named = (some: readonly NumberChange[]): readonly string[] => some.map(({ what }) => names[what].name);
  return [...line('Clearly different in the new version', clear), ...line('Different, but may be chance', lucky), ...line('About the same', named(changes.filter(looksSame))), ...line('Cannot be compared', named(changes.filter(({ change }) => change === 'not known')))];
}
