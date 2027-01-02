<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# change

What happened to one case between two versions: it broke, it was fixed, or neither.

Shares are compared, not the worst run, so more runs on one side do not make a version look worse. The comparison and the dashboard both go by this one table, so they never call different cases broken.

Uses [`judge`](../judge). Used by [`compare`](../compare), [`dashboard`](../dashboard), [`table`](../table).

## What it offers

- **`cannotTell`** ([changeRules.ts](changeRules.ts)): What is said when no rule fits.
- **`changeRules`** ([changeRules.ts](changeRules.ts)): What happened to a case, as a table.
- **`changes`** ([changeRules.ts](changeRules.ts)): Everything that can happen to a case, in the order in which it is counted.
- **`sentenceFor`** ([changeRules.ts](changeRules.ts)): The same rules in the words of the flowchart.
- **`factsOf`** ([whatChanged.ts](whatChanged.ts)): What the rules look at, for one case in two versions.
- **`whatChanged`** ([whatChanged.ts](whatChanged.ts)): What happened to one case, by the first rule that fits.
- **`shareNow`** ([tally.ts](tally.ts)): Is the new version right less often, more often, or equally often?
- **`tallyOf`** ([tally.ts](tally.ts)): Counts the runs of one case by their result.

Types: [`Change`](changeRules.ts), [`ChangeFacts`](changeRules.ts), [`Share`](tally.ts), [`Tally`](tally.ts)

## What works inside

- **`wasJudged`** ([tally.ts](tally.ts)): Is there a run that is right or wrong?
