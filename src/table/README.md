<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# table

Many versions of an agent in one table: the questions are the rows, the versions are the columns, and every cell says how many runs were right.

All versions are compared with one of them. Every comparison in the table shares the one time in 20 that luck is allowed, so the more versions and questions there are, the clearer a difference must be.

It counts right answers only. Where a difference started, honesty and your own strategies need two versions, and `compareVersions` shows them.

Uses [`chance`](../chance), [`change`](../change), [`expectation`](../expectation), [`judge`](../judge), [`mixUp`](../mixUp), [`recording`](../recording), [`report`](../report), [`running`](../running).

## Its steps

### Many versions in one table

```mermaid
flowchart TD
step_start["Take the versions"]
step_start --> step_each
step_each["Judge every version"]
step_each --> step_compare
step_compare["Compare them, question by question"]
step_compare --> step_mix_ups
step_mix_ups["Look for mixed up files"]
step_mix_ups --> step_table
step_table["Put the table together"]
```

What every step does:

- **Take the versions**: The same questions, asked to every version.
- **Judge every version**: Each on its own, with the same fixed rules.
- **Compare them, question by question**: Every version with the same one. All comparisons share the one time in 20 that luck is allowed.
- **Look for mixed up files**: Files that were built otherwise than the rest of their version, and two versions that were built the same.
- **Put the table together**: The questions as rows, the versions as columns.

### Judge one version

```mermaid
flowchart TD
step_take["Take the runs of this version"]
step_take --> step_judge
step_judge["Judge them"]
step_judge --> step_hand_over
step_hand_over["Hand over the results"]
```

What every step does:

- **Take the runs of this version**: The same questions as in every other version.
- **Hand over the results**: How many runs of every question were right.

Steps that are a flowchart of their own:

- **Judge them**

## What it offers

- **`compareMany`** ([compareMany.ts](compareMany.ts)): Judges any number of versions on the same questions, and puts them side by side in one table.
- **`tableText`** ([text.ts](text.ts)): The table as plain text, with what has to be known to read it, and everything that stands in the way of trusting it.

Types: [`SameSetUps`](types.ts), [`Table`](types.ts), [`TableCell`](types.ts), [`TableRow`](types.ts), [`TableVersion`](types.ts)

## What works inside

- **`judgeVersion`** ([chart.ts](chart.ts)): One version on its own, judged with the same flowchart as everywhere else.
- **`tableChart`** ([chart.ts](chart.ts)): Every version is judged once.
- **`mixedIn`** ([mixUps.ts](mixUps.ts)): Looks for files in the wrong version, each version beside the one that all are compared with, and for any two versions that describe the same set-up.
- **`rowsOf`** ([rows.ts](rows.ts)): One row for every question.
- **`cellText`** ([text.ts](text.ts)): How many runs were right, and in a word what that is against the version that all are compared with.

Types: [`Column`](chart.ts), [`ReadVersion`](mixUps.ts), [`JudgedVersion`](rows.ts)
