<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# report

The results as plain text, with the cases that need a person first. It also says what the strategies you brought object to, and names every file that was left out.

It decides nothing. Line breaks and control characters from a file are written out, so that no tool or model can add a line to a report.

Uses [`compare`](../compare), [`difference`](../difference), [`judge`](../judge), [`strategy`](../strategy). Used by [`dashboard`](../dashboard), [`facade`](../facade), [`patterns`](../patterns), [`people`](../people), [`release`](../release).

## What it offers

- **`changesText`** ([changes.ts](changes.ts)): A comparison as plain text, broken cases first.
- **`columnLines`** ([columns.ts](columns.ts)): One line for every strategy you brought.
- **`evaluationText`** ([evaluation.ts](evaluation.ts)): An evaluation as plain text, the cases that need a person first.
- **`leftOut`** ([leftOut.ts](leftOut.ts)): Every file and run that was not judged.
- **`countOf`** ([lines.ts](lines.ts)): `1 case`, `2 cases`.
- **`inFull`** ([lines.ts](lines.ts)): A question with what was asked before it, when the case says so.
- **`linesOf`** ([lines.ts](lines.ts)): Puts lines together.

## What works inside

- **`objections`** ([columns.ts](columns.ts)): What the strategies you brought object to in one case, each with its first reason.
- **`shifts`** ([columns.ts](columns.ts)): The columns in which one case got worse or better, honesty included.
