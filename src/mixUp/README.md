<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# mixUp

Was it the version you meant? One file of the old version among those of the new one makes a comparison wrong, and nothing in its result would say so.

Every saved run tells how its agent was built: the models, the memories, the system text, the tools with their descriptions, the step limit, the steps of its flowchart, and which AgentFootprint made the file. What most files of a version say is taken for that version. A field on which they do not agree, such as a system text with the time of day in it, is not compared.

It finds a mix-up of files, and not a wrong name. What a tool does inside is in no file, and neither is what you meant by a name that you gave.

Uses [`difference`](../difference), [`recording`](../recording). Used by [`dashboard`](../dashboard), [`facade`](../facade), [`release`](../release), [`report`](../report), [`run`](../run).

## What it offers

- **`mixUpsBetween`** ([find.ts](find.ts)): Finds such files in two versions at once, and tells when both versions describe one and the same set-up.
- **`mixUpsIn`** ([find.ts](find.ts)): Finds the files of one version that describe another set-up than most of the others.
- **`otherSetUp`** ([find.ts](find.ts)): Does this run describe another set-up than most of the runs before it?

Types: [`Read`](find.ts), [`RestsOn`](odd.ts), [`MixUp`](types.ts), [`SameSetUp`](types.ts), [`WithMixUps`](types.ts)

## What works inside

- **`stepsIn`** ([drawing.ts](drawing.ts)): The names of all steps in the drawing of a flowchart that AgentFootprint saves with a run, in its order.
- **`leavesOf`** ([leaves.ts](leaves.ts)): Every single value in some data with its path, for example `memories[0].retrieval`, written as JSON.
- **`oddOnes`** ([odd.ts](odd.ts)): Finds the files that say something else than most files of their version.
- **`setUpOf`** ([setUp.ts](setUp.ts)): Reads out of one file how its agent was built.
- **`shown`** ([shown.ts](shown.ts)): Two values as a person can compare them.
- **`parts`** ([types.ts](types.ts)): In this order the first difference is looked for, the most telling part first.
- **`nothing`** ([types.ts](types.ts)): In place of a field that is not there.
- **`isHidden`** ([types.ts](types.ts)): Was this hidden when the run was saved?
- **`saidIn`** ([usual.ts](usual.ts)): What a file says in a field.
- **`usualOf`** ([usual.ts](usual.ts)): Finds out what most files of a version say about how it was built.
- **`usuallySaid`** ([usual.ts](usual.ts)): What most files of a version say in a field.

Types: [`Files`](odd.ts), [`Apart`](odd.ts), [`SetUp`](types.ts), [`Part`](types.ts), [`Field`](usual.ts), [`Usual`](usual.ts)
