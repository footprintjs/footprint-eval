<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# report

The results as plain text, with the cases that need a person first. It also says what the strategies you brought object to, and names every file that was left out.

It decides nothing. Line breaks and control characters from a file are written out, so that no tool or model can add a line to a report.

Uses [`compare`](../compare), [`difference`](../difference), [`judge`](../judge), [`mixUp`](../mixUp), [`numbers`](../numbers), [`ownNumbers`](../ownNumbers), [`strategy`](../strategy). Used by [`dashboard`](../dashboard), [`facade`](../facade), [`patterns`](../patterns), [`people`](../people), [`release`](../release), [`run`](../run), [`table`](../table).

## What it offers

- **`changesText`** ([changes.ts](changes.ts)): A comparison as plain text, broken cases first.
- **`columnLines`** ([columns.ts](columns.ts)): One line for every strategy you brought.
- **`evaluationText`** ([evaluation.ts](evaluation.ts)): An evaluation as plain text, the cases that need a person first.
- **`leftOut`** ([leftOut.ts](leftOut.ts)): Every file and run that was not judged.
- **`countOf`** ([lines.ts](lines.ts)): `1 case`, `2 cases`.
- **`inFull`** ([lines.ts](lines.ts)): A question with what was asked before it, when the case says so.
- **`linesOf`** ([lines.ts](lines.ts)): Puts lines together.
- **`mixUpLine`** ([mixUps.ts](mixUps.ts)): One file of the other version, or one that was built otherwise, as a sentence.
- **`mixUpLines`** ([mixUps.ts](mixUps.ts)): Every mix-up in the files of one version.
- **`mixUpRemarks`** ([mixUps.ts](mixUps.ts)): The same for a page that shows one version at a time, with the questions that are about these files.
- **`sameSetUpLines`** ([mixUps.ts](mixUps.ts)): Said when two versions cannot be told apart by what their files describe.
- **`amountOf`** ([numbers.ts](numbers.ts)): The same with its unit: `1.93 s`, `0.000267 dollars`.
- **`digitsApart`** ([numbers.ts](numbers.ts)): How many digits it takes until two numbers read differently, at least three.
- **`digitsOf`** ([numbers.ts](numbers.ts)): A number with three digits that count: `1.93`, `0.000267`.
- **`unknownLines`** ([numbers.ts](numbers.ts)): What is not known, and in how many runs.
- **`wordFor`** ([numbers.ts](numbers.ts)): `slower`, `cheaper` and so on, but only when luck would rarely make such a difference.

Types: [`NumberedChanges`](changes.ts)

## What works inside

- **`objections`** ([columns.ts](columns.ts)): What the strategies you brought object to in one case, each with its first reason.
- **`shifts`** ([columns.ts](columns.ts)): The columns in which one case got worse or better, honesty included.
- **`restsOn`** ([mixUps.ts](mixUps.ts)): How many runs of a case come from such files, or nothing when none does.
- **`numberLines`** ([numbers.ts](numbers.ts)): What one version took.
- **`shiftLines`** ([numbers.ts](numbers.ts)): What the new version takes more or less of, the clear differences first.
- **`ownNumberText`** ([ownNumbers.ts](ownNumbers.ts)): What is usual in one version, how far it goes, and on how many runs that rests.
- **`ownShiftLines`** ([ownNumbers.ts](ownNumbers.ts)): One line for every number of your own: what it was, what it is now, and whether luck could have done that.
