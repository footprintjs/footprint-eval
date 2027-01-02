<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# mixUp

Was it the version you meant? One file of the old version among those of the new one makes a comparison wrong, and nothing in its result would say so.

Every saved run tells how its agent was built: the models, the memories, the system text, the tools with their descriptions, the step limit, the steps of its flowchart, and which AgentFootprint made the file. What most files of a version say is taken for that version. In a comparison the other version helps: files that say what it says, among files that do not, are in the wrong place. What fits the question, and is the same in both versions, is no difference.

Numbers and dates in the system text, and the version of AgentFootprint, can change while nobody changes the agent. They are named, and decide nothing.

It finds a mix-up of files, and not a wrong name. What a tool does inside is in no file, and neither is what you meant by a name that you gave.

Uses [`difference`](../difference), [`recording`](../recording). Used by [`dashboard`](../dashboard), [`facade`](../facade), [`release`](../release), [`report`](../report), [`run`](../run).

## What it offers

- **`otherSetUp`** ([another.ts](another.ts)): Does this run describe another set-up than most of the runs before it?
- **`mixUpsBetween`** ([find.ts](find.ts)): Finds such files in two versions at once, and tells when both versions describe one and the same set-up.
- **`mixUpsIn`** ([find.ts](find.ts)): Finds the files of one version that describe another set-up than most of the others.

Types: [`Read`](find.ts), [`RestsOn`](odd.ts), [`MixUp`](types.ts), [`SameSetUp`](types.ts), [`WithMixUps`](types.ts)

## What works inside

- **`stepsIn`** ([drawing.ts](drawing.ts)): The names of all steps in the drawing of a flowchart that AgentFootprint saves with a run, in its order.
- **`dates`** ([fields.ts](fields.ts)): The name of the field that holds what was taken out of the system text.
- **`isWeak`** ([fields.ts](fields.ts)): Can this change while nobody changes the agent, as the day or the version of AgentFootprint does?
- **`known`** ([fields.ts](fields.ts)): What is said, without the files that do not know it.
- **`rowsOf`** ([fields.ts](fields.ts)): Every field of one version.
- **`pairsOf`** ([fields.ts](fields.ts)): Every field of two versions.
- **`turned`** ([fields.ts](fields.ts)): The same pair, seen from the other version.
- **`goesWithTheQuestion`** ([fields.ts](fields.ts)): Do all files of both versions that were asked the same say the same?
- **`askedIn`** ([find.ts](find.ts)): What a run was asked, with everything that was asked before it in the same conversation.
- **`filesOf`** ([find.ts](find.ts)): Reads out of every run how its agent was built, and finds its place in the list that was handed in.
- **`leavesOf`** ([leaves.ts](leaves.ts)): Every single value in some data with its path, for example `memories[0].retrieval`, written as JSON.
- **`masked`** ([masked.ts](masked.ts)): Takes the numbers and dates out of a text.
- **`oddOnes`** ([odd.ts](odd.ts)): Finds the files that say something else than the others of their version.
- **`sameSetUpIn`** ([same.ts](same.ts)): Do both versions describe one and the same set-up?
- **`setUpOf`** ([setUp.ts](setUp.ts)): Reads out of one file how its agent was built.
- **`shown`** ([shown.ts](shown.ts)): Two values as a person can compare them.
- **`straysIn`** ([strays.ts](strays.ts)): Which files of a version describe the other one: wherever a field tells the two apart, they say what the other version says.
- **`parts`** ([types.ts](types.ts)): In this order the first difference is looked for, the most telling part first.
- **`nothing`** ([types.ts](types.ts)): In place of a field that is not there.
- **`isHidden`** ([types.ts](types.ts)): Was this hidden when the run was saved?
- **`majorityOf`** ([usual.ts](usual.ts)): What more than half of these say.
- **`usualOf`** ([usual.ts](usual.ts)): What is usual among these.

Types: [`Field`](fields.ts), [`Files`](fields.ts), [`Said`](fields.ts), [`Row`](fields.ts), [`Pair`](fields.ts), [`SetUp`](types.ts), [`Part`](types.ts)
