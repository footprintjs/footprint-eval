<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# expectation

The questions, and what a right answer to each of them is, as plain data. One thing can have several wordings, of which one is enough. When nobody knows the answer yet, the case says so.

It says how an answer misses, which cases contradict each other, and which lists could not judge anything.

Uses [`wording`](../wording). Used by [`collect`](../collect), [`compare`](../compare), [`facade`](../facade), [`judge`](../judge), [`run`](../run), [`strategy`](../strategy), [`table`](../table).

## What it offers

- **`InvalidCaseError`** ([admit.ts](admit.ts)): A case cannot be used.
- **`admitCases`** ([admit.ts](admit.ts)): Refuses a list of cases that could not judge anything: a case that expects nothing would call every answer right.
- **`asksIt`** ([asks.ts](asks.ts)): Is this what the case asks?
- **`whyNotIt`** ([asks.ts](asks.ts)): Why a run with the same question is not what the case asks, or why nobody can know.
- **`inputFit`** ([input.ts](input.ts)): Did every tool work with the input that the case names?
- **`misfits`** ([check.ts](check.ts)): What is wrong with the words of an answer.
- **`unusedTools`** ([check.ts](check.ts)): Tools that had to be used and did not run, or ran and failed.
- **`conflictsOf`** ([conflict.ts](conflict.ts)): The other cases that ask the same and, taken together, can never be right with this one.

Types: [`Asking`](asks.ts), [`Call`](input.ts), [`Fit`](input.ts), [`Case`](types.ts), [`Expectation`](types.ts), [`WantedCall`](types.ts)

## What works inside

- **`mayMeet`** ([asks.ts](asks.ts)): Could one run be what both cases ask?
- **`contradictsItself`** ([conflict.ts](conflict.ts)): Says and never says the same thing, so no answer could ever be right.
- **`fitOf`** ([input.ts](input.ts)): Is everything that is wanted in what was given?
- **`wordings`** ([wordings.ts](wordings.ts)): The wordings that are good enough for one thing an answer must say.
