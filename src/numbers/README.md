<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# numbers

What did the runs take: how long, how many calls, how many tokens, how many dollars?

AgentFootprint's recorder has timed and counted every step already. This folder only adds up. It never decides what is right.

What a recording does not hold is "not known", never 0: a run without token counts must not look cheap, and a run that broke off must not look fast. Dollars come from the price you give, and without one there are none.

Uses [`chance`](../chance), [`recording`](../recording). Used by [`dashboard`](../dashboard), [`facade`](../facade), [`report`](../report).

## What it offers

- **`numberChanges`** ([changes.ts](changes.ts)): What the new version takes more or less of.
- **`admitPrices`** ([price.ts](price.ts)): Takes the prices as they are now, and refuses what cannot be one.
- **`numbersOf`** ([sumUp.ts](sumUp.ts)): What all runs of one version took.

Types: [`Measure`](changes.ts), [`NumberChange`](changes.ts), [`Price`](price.ts), [`Prices`](price.ts), [`Numbers`](sumUp.ts), [`WithNumbers`](sumUp.ts), [`PricedStep`](took.ts), [`RunNumbers`](took.ts)

## What works inside

- **`costOf`** ([price.ts](price.ts)): What one model call cost, or why nobody can know.
- **`middleOf`** ([sumUp.ts](sumUp.ts)): The one in the middle.
- **`meanOf`** ([sumUp.ts](sumUp.ts)): The average.
- **`allOf`** ([sumUp.ts](sumUp.ts)): Every known number of one kind.
- **`tookOf`** ([took.ts](took.ts)): Reads what one run took.
