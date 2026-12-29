<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# money

A limit in dollars for everything that calls a paid model. The most a call can cost is set aside before it is sent, so not even many calls at once can pass the limit.

It sends nothing itself. A call without a receipt counts with the most it could have cost.

Uses no other folder. Used by [`aiJudge`](../aiJudge), [`talk`](../talk).

## What it offers

- **`admitPayer`** ([admit.ts](admit.ts)): Refuses a model without a price or a limit, before anything is spent.
- **`costOf`** ([money.ts](money.ts)): What it did cost, or nothing when the provider gave no usable receipt.
- **`mostItCanCost`** ([money.ts](money.ts)): The most a request can cost.
- **`oneCallOn`** ([money.ts](money.ts)): The money of one call: sets it aside, counts what it really cost, and gives back the rest.
- **`purseWith`** ([money.ts](money.ts)): Counts every call before it is sent, so that many calls at once cannot pass the limit together.

Types: [`Payer`](admit.ts), [`Payment`](admit.ts), [`OneCall`](money.ts), [`Purse`](money.ts), [`Price`](types.ts)
