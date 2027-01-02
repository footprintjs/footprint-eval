<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# difference

The first step at which a new version really differs from the old one.

What counts as noise is measured: every field that differs between two runs of the old version at the same step. Another step, tool or row that changes proves nothing about this one. More old runs show more noise. Changing places that come before the first difference are named, because a real change can hide there. A difference after the last call of the model is marked, because it is the answer or follows from it.

A text that holds JSON is compared field by field, unless reading it would lose something. Names out of a file are quoted unless they are plain.

Left out by name, because two runs can agree on them by chance: streamed pieces, ids of calls and runs, and AgentFootprint's own counts of time, size and money. Some counts are still compared, for example `actual`, `overflowBy` and `projected` in the steps that report a limit, and the `bytes` of something the agent stored. A model's thoughts and their traces are left out too, because it decides anew before each call whether to think.

Uses no other folder. Used by [`compare`](../compare), [`mixUp`](../mixUp), [`patterns`](../patterns), [`report`](../report).

## What it offers

- **`keyIn`** ([names.ts](names.ts)): The path of a key.
- **`named`** ([names.ts](names.ts)): A name out of a file, for example of a tool.
- **`whereTheyPart`** ([whereTheyPart.ts](whereTheyPart.ts)): Where the new version parts ways with the old one.

Types: [`Step`](steps.ts), [`Comparison`](whereTheyPart.ts), [`Difference`](whereTheyPart.ts)

## What works inside

- **`fields`** ([fields.ts](fields.ts)): Every field in which two values differ.
- **`upTo`** ([fields.ts](fields.ts)): A path and everything it lies in: `a.b[0]`, `a.b`, `a` and the whole.
- **`shape`** ([fields.ts](fields.ts)): A field without its place in a list: `rows[3].text` is `rows[].text`.
- **`differing`** ([noise.ts](noise.ts)): The fields in which two steps differ, without bookkeeping and thoughts.
- **`noiseAt`** ([noise.ts](noise.ts)): Tells whether a difference at one step is noise: the old version shows it between its own runs, at this very step.
- **`newAt`** ([noise.ts](noise.ts)): Tells whether the new run has a value here that no old run had.
- **`held`** ([opened.ts](opened.ts)): What a value holds under a key, and nothing that every object has by birth, such as `constructor`.
- **`isBag`** ([opened.ts](opened.ts)): Is this something with keys?
- **`opened`** ([opened.ts](opened.ts)): Gives the data in a text of JSON, because many tools return their data as one text.
- **`short`** ([short.ts](short.ts)): A value in at most 80 characters.
- **`kind`** ([steps.ts](steps.ts)): What kind of step this is and whose, without the name of the program that wrote it.
- **`isSameKind`** ([steps.ts](steps.ts)): Do two runs take the same kind of step here, and by the same agent?
- **`lastCallOf`** ([steps.ts](steps.ts)): The place of the model's last call.
- **`stepsOf`** ([steps.ts](steps.ts)): The steps worth comparing, each named after its tool or its part of the prompt.
- **`isBeside`** ([steps.ts](steps.ts)): Fields that say nothing about what a version does.

Types: [`FieldDifference`](fields.ts), [`NamedStep`](steps.ts)
