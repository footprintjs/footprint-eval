/**
 * A limit in dollars for everything that calls a paid model. The most a call can cost is set aside before it is sent, so not even many calls at once can pass the limit.
 *
 * It sends nothing itself. A call without a receipt counts with the most it could have cost.
 */
export { admitPayer, type Payer, type Payment } from './admit.js';
export { costOf, mostItCanCost, oneCallOn, purseWith, type OneCall, type Purse } from './money.js';
export type { Price } from './types.js';
