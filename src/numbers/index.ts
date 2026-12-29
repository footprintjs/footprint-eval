/**
 * What did the runs take: how long, how many calls, how many tokens, how many dollars?
 *
 * AgentFootprint's recorder has timed and counted every step already. This folder only adds up. It never decides what is right.
 *
 * What a recording does not hold is "not known", never 0: a run without token counts must not look cheap, and a run that broke off must not look fast. Dollars come from the price you give, and without one there are none.
 */
export { numberChanges, type NumberChange } from './changes.js';
export { admitPrices, type Price, type Prices } from './price.js';
export { numbersOf, type Numbers, type WithNumbers } from './sumUp.js';
export type { PricedStep, RunNumbers } from './took.js';
export type { Measure } from './typical.js';
