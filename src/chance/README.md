<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# chance

Could this difference be luck? An agent that is right 9 times in 10 also gives 5 right answers today and 4 tomorrow, without any change.

It takes the right and wrong runs of two versions and asks how often luck alone would share them out this unevenly (Fisher's exact test). Up to once in 20 times counts as more than luck. With three runs or fewer on both sides it never does. When several things are looked at, they share that one time in 20.

When many questions got worse and hardly one got better, or several fell far, it says whether luck explains all of them together.

Uses no other folder. Used by [`compare`](../compare), [`release`](../release).

## What it offers

- **`chanceOf`** ([mayBeChance.ts](mayBeChance.ts)): If nothing had changed, how often would luck alone share out the right and the wrong runs at least this unevenly?
- **`mayBeChance`** ([mayBeChance.ts](mayBeChance.ts)): True when luck alone makes such a difference more than once in 20 times.
- **`chanceOfSoFew`** ([oneWay.ts](oneWay.ts)): If nothing had changed in any question, how often would all of them together have this few right runs in the new version, or fewer?
- **`chanceOfWorse`** ([oneWay.ts](oneWay.ts)): If a change went either way as easily as a coin falls, how often would at least this many of them be for the worse?
- **`isMostlyLess`** ([oneWay.ts](oneWay.ts)): True when the new version has fewer right runs, and luck alone makes them so few once in 20 times at most.
- **`isMostlyWorse`** ([oneWay.ts](oneWay.ts)): True when more got worse than got better, and luck alone makes that so uneven once in 20 times at most.

Types: [`Count`](mayBeChance.ts), [`OneQuestion`](oneWay.ts)

## What works inside

- **`logFactorials`** ([mayBeChance.ts](mayBeChance.ts)): The logarithm of k!
- **`waysToShare`** ([mayBeChance.ts](mayBeChance.ts)): Every way to share out the same right and wrong runs between the two versions.
- **`isOften`** ([mayBeChance.ts](mayBeChance.ts)): Is this more than one time in 20, shared out among all the things you look at?
