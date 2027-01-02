<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# release

May this version go out? Yes or no, with every reason against it.

It only reads what an evaluation or a comparison has found, and judges nothing itself. Every rule that fits speaks, not only the first one. A yes has to be earned: when nothing was judged, or a part of this version could not be judged, the answer is no.

Uses [`chance`](../chance), [`compare`](../compare), [`judge`](../judge), [`mixUp`](../mixUp), [`report`](../report), [`running`](../running).

## Its steps

### May it go out?

```mermaid
flowchart LR
step_count["Count what speaks against it"]
step_count --> step_against
step_against["What speaks against it?"]
step_against --> step_nothing_judged
step_nothing_judged["nothing-judged"]
step_against --> step_mixed_up
step_mixed_up["mixed-up"]
step_against --> step_broke
step_broke["broke"]
step_against --> step_crashes
step_crashes["crashes"]
step_against --> step_wrong
step_wrong["wrong"]
step_against --> step_not_judged
step_not_judged["not-judged"]
step_against --> step_old_not_judged
step_old_not_judged["old-not-judged"]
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
- **nothing-judged**: When no answer could be called right or wrong, and no column you asked for said anything about one.
- **mixed-up**: When a file seems to belong to the other version.
- **broke**: When a question is right less often than before.
- **crashes**: When a question whose right answer nobody knows crashed more often than before.
- **wrong**: When a question got a wrong answer, and nobody knew that before.
- **not-judged**: When a run could not be judged.
- **old-not-judged**: When an old run could not be judged, so a question may have been better before.
- **not-read**: When a file could not be read.
- **column-objects**: When a column that you asked for objects, or got worse.
- **column-silent**: When a column that you asked for broke down, or did not judge an answer that it had to.
- **Say yes or no**: Yes only when nothing was counted against it.

## What it offers

- **`mayRelease`** ([mayRelease.ts](mayRelease.ts)): May this version go out?

Types: [`Release`](mayRelease.ts), [`Asked`](findings.ts), [`Findings`](findings.ts)

## What works inside

- **`releaseRules`** ([chart.ts](chart.ts)): The rules.
- **`releaseChart`** ([chart.ts](chart.ts)): May it go out?
- **`newest`** ([findings.ts](findings.ts)): The new version: the one that shall go out.
- **`comparisonIn`** ([findings.ts](findings.ts)): Both versions, when there were two.
- **`admitAsked`** ([findings.ts](findings.ts)): Refuses what could never stop anything, such as a misspelled column.
- **`allOf`** ([moves.ts](moves.ts)): Runs that were judged.
- **`moveOf`** ([moves.ts](moves.ts)): Did it get worse?
- **`movesIn`** ([moves.ts](moves.ts)): Every question in every respect that counts: answers first, then crashes, then the columns that were named.
- **`notesOn`** ([notes.ts](notes.ts)): What does not stop a release, and should not stay unsaid either.
- **`areOther`** ([objections.ts](objections.ts)): Files that describe the other version.
- **`objectionsTo`** ([objections.ts](objections.ts)): Goes through everything that was found, and sorts out what speaks against it.
- **`sentences`** ([sentences.ts](sentences.ts)): Every objection as a sentence.
- **`isSettled`** ([sides.ts](sides.ts)): Right, wrong, or an answer whose question nobody has answered yet.
- **`isOpen`** ([sides.ts](sides.ts)): Does nobody know the right answer to this question yet?
- **`answersIn`** ([sides.ts](sides.ts)): Right and wrong answers.
- **`crashesIn`** ([sides.ts](sides.ts)): Answers and crashes, for a question whose right answer nobody knows.
- **`columnIn`** ([sides.ts](sides.ts)): What one column calls good and bad.
- **`toldIn`** ([sides.ts](sides.ts)): Answers about which one column said good or bad, and answers about which it had to and did not.

Types: [`Compared`](findings.ts), [`Respect`](moves.ts), [`Moved`](moves.ts), [`Objection`](objections.ts), [`Objections`](objections.ts), [`Side`](sides.ts)
