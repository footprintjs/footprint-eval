import type { Cell, Look, Strategy } from './types.js';

/** Puts one sentence into the record of the evaluation. `why` shows it below the verdict. */
export type Tell = (step: string) => void;

/** A cell as the record keeps it. The cells of the report are without the steps. */
export interface ToldCell extends Cell {
  readonly steps?: readonly string[];
}

type Judge = Strategy['judge'];
type TellingJudge = (look: Look, tell?: Tell) => ReturnType<Judge>;

/** Judges of this library that tell their steps. Any other one is asked with the look alone, so that it never gets something it did not ask for. */
const tellers = new WeakSet<object>();

/** Marks a judge of this library as one that tells its steps. */
export function telling(judge: TellingJudge): Judge {
  tellers.add(judge);
  return judge;
}

/** The same judge, always asked on the object it came from. */
export const boundTo = (owner: object, judge: Judge): Judge => (tellers.has(judge) ? telling((look, tell) => (judge as TellingJudge).call(owner, look, tell)) : (look) => judge.call(owner, look));

/** Asks a strategy about one run. Only a judge that is marked also gets a way to tell its steps. */
export const askedWith = (strategy: Strategy, look: Look, tell: Tell): ReturnType<Judge> => (tellers.has(strategy.judge) ? (strategy.judge as TellingJudge)(look, tell) : strategy.judge(look));

/** The cell for the report, without the steps. */
export const withoutSteps = ({ steps: _, ...cell }: ToldCell): Cell => cell;
