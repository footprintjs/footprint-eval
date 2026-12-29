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

Types: [`NumberChange`](changes.ts), [`Price`](price.ts), [`Prices`](price.ts), [`Numbers`](sumUp.ts), [`WithNumbers`](sumUp.ts), [`PricedStep`](took.ts), [`RunNumbers`](took.ts), [`Measure`](typical.ts)

## What works inside

- **`costOf`** ([price.ts](price.ts)): What one model call cost, or why nobody can know.
- **`tookOf`** ([took.ts](took.ts)): Reads what one run took.
- **`middleOf`** ([typical.ts](typical.ts)): The one in the middle.
- **`byQuestion`** ([typical.ts](typical.ts)): Every known number of one kind, question by question.
- **`typicalIn`** ([typical.ts](typical.ts)): One number for one question.
- **`typicalOf`** ([typical.ts](typical.ts)): One number for all questions: of each question the middle run for seconds, and the average for everything else, and then the average of the questions.
- **`unseenIn`** ([unseen.ts](unseen.ts)): AgentFootprint can shorten a long conversation with an extra model call.

Types: [`Unseen`](unseen.ts)
