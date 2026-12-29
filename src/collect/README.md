<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# collect

Takes the questions out of saved runs, letter for letter, so that a real run can become a test.

What is right only a person can say. So every question starts as `{ unknown: true }`, and you put the answer in once you know it. An answer of the agent is never taken for the right one.

Uses [`expectation`](../expectation), [`recording`](../recording).

## What it offers

- **`casesFrom`** ([casesFrom.ts](casesFrom.ts)): One case for every question that your runs asked and that `known` does not have yet.

## What works inside

- **`nameFor`** ([nameFor.ts](nameFor.ts)): A short name for a question, out of its first words: `how-hot-is-east`.
