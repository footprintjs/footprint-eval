<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# ownNumbers

The numbers that your own strategies give back, such as how many of the right notes reached the model: what is usual in each version, and whether that changed.

They change no verdict. A run without the number is "not known", never 0. In a comparison such a run is taken as if it had gone against the change, so a version that crashes in its bad runs does not look better by those that are left.

A difference has to pass the same check for luck as time and tokens, and all numbers that are compared share the one time in 20.

Uses [`chance`](../chance), [`judge`](../judge), [`strategy`](../strategy). Used by [`facade`](../facade), [`report`](../report).

## What it offers

- **`ownChanges`** ([changes.ts](changes.ts)): What the new version has more or less of, for every strategy that counts something.
- **`ownNumbers`** ([usual.ts](usual.ts)): What is usual in one version, for every strategy that counts something.

Types: [`OwnNumberChange`](changes.ts), [`OwnNumber`](usual.ts), [`WithOwnNumbers`](usual.ts)

## What works inside

- **`meanOf`** ([byQuestion.ts](byQuestion.ts)): The plain average.
- **`usualOf`** ([byQuestion.ts](byQuestion.ts)): First one average for each question, and then the average of those.
- **`counting`** ([byQuestion.ts](byQuestion.ts)): Each strategy that counts something, and what.
- **`byQuestion`** ([byQuestion.ts](byQuestion.ts)): The numbers of one strategy, question by question.

Types: [`Question`](byQuestion.ts)
