<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# facade

The two functions you call. They check the cases, read the files, run the flowchart and hand back the result. No rules live here.

The flowcharts are loaded when one of the two is called, so a program that only imports the library does not wait for them.

Uses [`compare`](../compare), [`expectation`](../expectation), [`judge`](../judge), [`mixUp`](../mixUp), [`numbers`](../numbers), [`ownNumbers`](../ownNumbers), [`recording`](../recording), [`report`](../report), [`running`](../running), [`strategy`](../strategy).

## What it offers

- **`compareVersions`** ([compareVersions.ts](compareVersions.ts)): Judges two versions of an agent on the same questions, and shows for each case what changed and where it started.
- **`evaluate`** ([evaluate.ts](evaluate.ts)): Judges saved runs against your questions, and what a right answer to each of them is.

Types: [`Bring`](evaluate.ts), [`Evaluation`](evaluate.ts)

## What works inside

- **`countWith`** ([countWith.ts](countWith.ts)): Prepares what the runs took, or nothing when nobody asked.
- **`usualAtOnce`** ([evaluate.ts](evaluate.ts)): How many looks run at the same time when nobody says otherwise.
