/**
 * One way to judge a run that you bring yourself: a fixed rule, an AI judge, or a list of a person's verdicts. It gets one run and gives back good, bad or cannot tell, with a reason.
 *
 * A strategy that crashes, or gives back something else than a verdict, spoils only its own column and never counts as good. It works on copies, so it cannot change a file or what another strategy sees.
 *
 * It may also give back a number of its own. That stands beside the verdict and changes none.
 *
 * The library's own AI judge also tells its steps, and `why` shows them. A strategy that you bring is asked with the run alone.
 */
export { admitStrategies, builtIn, InvalidStrategyError } from './admit.js';
export { ask, cannotTell } from './ask.js';
export { lookAt } from './look.js';
export { telling, withoutSteps, type Tell, type ToldCell } from './telling.js';
export type { Cell, Look, NumberKind, Opinion, Strategy, Verdict } from './types.js';
