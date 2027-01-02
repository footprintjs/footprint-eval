<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# mixUp

Was it the version you meant? One file of the old version among those of the new one makes a comparison wrong, and nothing in its result would say so.

Every saved run tells how its agent was built: the models, the memories, the system text, the tools with their descriptions, the step limit, the steps of its flowchart, and which AgentFootprint made the file. What most files of a version say is taken for that version. In a comparison the other version helps: files that say what it says, among files that do not, are in the wrong place. Tools, instructions and facts may be there for some questions only, so they are compared question by question, and so is a text or a model that both versions choose by the question. Everything else is compared in all files at once. What only one version chooses by the question is compared both ways, and can look like a mix-up when it is none.

Numbers and dates in the system text, and the version of AgentFootprint, can change while nobody changes the agent. They are named, and decide nothing.

It finds a mix-up of files, and not a wrong name. What a tool does inside is in no file, and neither is what you meant by a name that you gave.

Uses [`difference`](../difference), [`recording`](../recording). Used by [`dashboard`](../dashboard), [`facade`](../facade), [`release`](../release), [`report`](../report), [`run`](../run), [`table`](../table).

## What it offers

- **`otherSetUp`** ([another.ts](another.ts)): Does this run describe another set-up than most of the runs before it?
- **`mixUpsBetween`** ([find.ts](find.ts)): Finds such files in two versions at once, and tells when both versions describe one and the same set-up.
- **`mixUpsIn`** ([find.ts](find.ts)): Finds the files of one version that describe another set-up than most of the others.

Types: [`Read`](find.ts), [`RestsOn`](odd.ts), [`MixUp`](types.ts), [`SameSetUp`](types.ts), [`WithMixUps`](types.ts)

## What works inside

- **`systemText`** ([fields.ts](fields.ts)): What `.system()` and `.steering()` say.
- **`added`** ([fields.ts](fields.ts)): What instructions and facts add to it.
- **`datesIn`** ([fields.ts](fields.ts)): The name of the field that holds what was taken out of such a text.
- **`isWeak`** ([fields.ts](fields.ts)): Can this change while nobody changes the agent, as the day or the version of AgentFootprint does?
- **`mayFit`** ([fields.ts](fields.ts)): Can this fit the question?
- **`known`** ([fields.ts](fields.ts)): What is said, without the files that do not know it.
- **`saidIn`** ([fields.ts](fields.ts)): What one file says in a field.
- **`fieldsIn`** ([fields.ts](fields.ts)): Every field that one of these files has, in the order in which a difference is looked for.
- **`rowsOf`** ([fields.ts](fields.ts)): Every field of one version.
- **`askedIn`** ([find.ts](find.ts)): What a run was asked, with everything that was asked before it in the same conversation.
- **`filesOf`** ([find.ts](find.ts)): Reads out of every run how its agent was built, and finds its place in the list that was handed in.
- **`firstCallIn`** ([firstCall.ts](firstCall.ts)): What the first call of a model was given by whoever built its agent.
- **`leavesOf`** ([leaves.ts](leaves.ts)): Every single value in some data with its path, for example `memories[0].retrieval`, written as JSON.
- **`masked`** ([masked.ts](masked.ts)): Takes the numbers and dates out of a text.
- **`oddOnes`** ([odd.ts](odd.ts)): Finds the files that say something else than the others of their version.
- **`placesIn`** ([pairs.ts](pairs.ts)): The places of the files, by what they were asked.
- **`goesWithTheQuestion`** ([pairs.ts](pairs.ts)): Does this go with the question in both versions?
- **`turned`** ([pairs.ts](pairs.ts)): The same, seen from the other version.
- **`pairsOf`** ([pairs.ts](pairs.ts)): Puts two versions side by side, field by field.
- **`sameSetUpIn`** ([same.ts](same.ts)): Do both versions describe one and the same set-up?
- **`sameOnlyFor`** ([same.ts](same.ts)): The questions for which both versions describe the same set-up, when for another question they clearly do not.
- **`setUpOf`** ([setUp.ts](setUp.ts)): Reads out of one file how its agent, or every agent in its flowchart, was built.
- **`shown`** ([shown.ts](shown.ts)): Two values as a person can compare them.
- **`markedIn`** ([strays.ts](strays.ts)): The files to be named: those that describe the other version, or those that do not when they are fewer.
- **`straysIn`** ([strays.ts](strays.ts)): For every file of a version, whether it describes the other one: wherever a field tells the two apart, it says what the other version says.
- **`parts`** ([types.ts](types.ts)): In this order the first difference is looked for, the most telling part first.
- **`inPlace`** ([types.ts](types.ts)): Where in a whole flowchart something stands.
- **`isCalled`** ([types.ts](types.ts)): Is this that part or that field, wherever it stands?
- **`nothing`** ([types.ts](types.ts)): In place of a field that is not there.
- **`isHidden`** ([types.ts](types.ts)): Was this hidden when the run was saved?
- **`majorityOf`** ([usual.ts](usual.ts)): What more than half of these say.
- **`usualOf`** ([usual.ts](usual.ts)): What is usual among these.
- **`looksAt`** ([wrongPlace.ts](wrongPlace.ts)): Looks for files in the wrong place in both versions.

Types: [`Field`](fields.ts), [`Files`](fields.ts), [`Said`](fields.ts), [`Row`](fields.ts), [`Side`](pairs.ts), [`Pair`](pairs.ts), [`Pairs`](pairs.ts), [`Strays`](strays.ts), [`SetUp`](types.ts), [`Part`](types.ts), [`Look`](wrongPlace.ts)
