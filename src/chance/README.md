<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# chance

Could this difference be luck? An agent that is right 9 times in 10 also gives 5 right answers today and 4 tomorrow, without any change.

It takes the right and wrong runs of two versions and asks how often luck alone would share them out this unevenly (Fisher's exact test). Up to once in 20 times counts as more than luck. With three runs or fewer on both sides it never does. When several things are looked at, they share that one time in 20.

For numbers such as seconds it asks something else: how many runs of the new version lie in the higher half of their own question? A question is only compared with itself, so a slow question does not look like a slow version.

Uses no other folder. Used by [`compare`](../compare), [`numbers`](../numbers), [`ownNumbers`](../ownNumbers), [`release`](../release), [`run`](../run), [`table`](../table).

## What it offers

- **`chanceOfShift`** ([halves.ts](halves.ts)): How often luck alone would shift the numbers of the new version at least so far in this direction.
- **`clearShift`** ([halves.ts](halves.ts)): Which way the new version clearly went, or nothing when luck alone makes such a shift more than once in 20 times.
- **`wayOf`** ([halves.ts](halves.ts)): Which way one question went, by the halves that `clearShift` counts too.
- **`chanceOf`** ([mayBeChance.ts](mayBeChance.ts)): If nothing had changed, how often would luck alone share out the right and the wrong runs at least this unevenly?
- **`mayBeChance`** ([mayBeChance.ts](mayBeChance.ts)): True when luck alone makes such a difference more than once in 20 times.
- **`runsNeeded`** ([mayBeChance.ts](mayBeChance.ts)): How often every question has to be asked in both versions before any difference can be told from luck.

Types: [`Numbered`](halves.ts), [`Count`](mayBeChance.ts)

## What works inside

- **`logFactorials`** ([mayBeChance.ts](mayBeChance.ts)): The logarithm of k!
- **`isOften`** ([mayBeChance.ts](mayBeChance.ts)): Is this more than one time in 20, shared out among all the things you look at?
