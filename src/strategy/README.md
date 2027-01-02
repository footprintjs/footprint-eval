<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# strategy

One way to judge a run that you bring yourself: a fixed rule, an AI judge, or a list of a person's verdicts. It gets one run and gives back good, bad or cannot tell, with a reason.

A strategy that crashes, or gives back something else than a verdict, spoils only its own column and never counts as good. It works on copies, so it cannot change a file or what another strategy sees.

It may also give back a number of its own. That stands beside the verdict and changes none.

The library's own AI judge also tells its steps, and `why` shows them. A strategy that you bring is asked with the run alone.

Uses [`expectation`](../expectation), [`recording`](../recording). Used by [`aiJudge`](../aiJudge), [`compare`](../compare), [`dashboard`](../dashboard), [`facade`](../facade), [`judge`](../judge), [`ownNumbers`](../ownNumbers), [`people`](../people), [`report`](../report).

## What it offers

- **`admitStrategies`** ([admit.ts](admit.ts)): Refuses strategies that could not fill a column of their own.
- **`builtIn`** ([admit.ts](admit.ts)): The columns every evaluation has.
- **`InvalidStrategyError`** ([admit.ts](admit.ts)): A strategy cannot be used.
- **`ask`** ([ask.ts](ask.ts)): Asks one strategy about one run.
- **`cannotTell`** ([ask.ts](ask.ts)): A cell that says nothing about the run, and why.
- **`lookAt`** ([look.ts](look.ts)): What one strategy sees of one run.
- **`telling`** ([telling.ts](telling.ts)): Marks a judge of this library as one that tells its steps.
- **`withoutSteps`** ([telling.ts](telling.ts)): The cell for the report, without the steps.

Types: [`Tell`](telling.ts), [`ToldCell`](telling.ts), [`Cell`](types.ts), [`Look`](types.ts), [`NumberKind`](types.ts), [`Opinion`](types.ts), [`Strategy`](types.ts), [`Verdict`](types.ts)

## What works inside

- **`boundTo`** ([telling.ts](telling.ts)): The same judge, always asked on the object it came from.
- **`askedWith`** ([telling.ts](telling.ts)): Asks a strategy about one run.
- **`notCountedBy`** ([telling.ts](telling.ts)): What the judge did not count.
