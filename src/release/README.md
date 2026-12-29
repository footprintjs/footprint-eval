<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# release

May this version go out? Yes or no, with every reason against it.

It only reads what an evaluation or a comparison has found, and judges nothing itself. Every rule that fits speaks, not only the first one. A yes has to be earned: when nothing was judged, or a part could not be judged, the answer is no.

Uses [`chance`](../chance), [`compare`](../compare), [`judge`](../judge), [`report`](../report), [`running`](../running).

## Its steps

### May it go out?

```mermaid
flowchart LR
step_count["Count what speaks against it"]
step_count --> step_against
step_against["What speaks against it?"]
step_against --> step_nothing_judged
step_nothing_judged["nothing-judged"]
step_against --> step_broke
step_broke["broke"]
step_against --> step_crashes
step_crashes["crashes"]
step_against --> step_wrong
step_wrong["wrong"]
step_against --> step_not_judged
step_not_judged["not-judged"]
step_against --> step_not_read
step_not_read["not-read"]
step_against --> step_column_objects
step_column_objects["column-objects"]
step_against --> step_column_silent
step_column_silent["column-silent"]
step_against --> step_say
step_say["Say yes or no"]
```

What every step does:

- **Count what speaks against it**: In what the evaluation or the comparison has found. Nothing is judged again.
- **What speaks against it?**: Every rule that fits, not only the first.
- **nothing-judged**: When no answer could be called right or wrong, and no column you asked for said anything.
- **broke**: When a question is right less often than before.
- **crashes**: When a question whose right answer nobody knows crashed more often than before.
- **wrong**: When a question got a wrong answer, and nobody knew that before.
- **not-judged**: When a run could not be judged.
- **not-read**: When a file could not be read.
- **column-objects**: When a column that you asked for objects, or got worse.
- **column-silent**: When a column that you asked for said nothing at all, or broke down.
- **Say yes or no**: Yes only when no rule spoke.

## What it offers

- **`mayRelease`** ([mayRelease.ts](mayRelease.ts)): May this version go out?

Types: [`Release`](mayRelease.ts), [`Asked`](findings.ts), [`Findings`](findings.ts)

## What works inside

- **`releaseRules`** ([chart.ts](chart.ts)): The rules.
- **`releaseChart`** ([chart.ts](chart.ts)): May it go out?
- **`newest`** ([findings.ts](findings.ts)): The new version: the one that shall go out.
- **`comparisonIn`** ([findings.ts](findings.ts)): Both versions, when there were two.
- **`admitAsked`** ([findings.ts](findings.ts)): Refuses what could never stop anything, such as a misspelled column.
- **`gotWorse`** ([gotWorse.ts](gotWorse.ts)): The questions that got worse and count.
- **`objectionsTo`** ([objections.ts](objections.ts)): Goes through everything that was found, and sorts out what speaks against it.
- **`sentences`** ([objections.ts](objections.ts)): Every objection as a sentence.

Types: [`Moved`](gotWorse.ts), [`Objection`](objections.ts), [`Objections`](objections.ts)
