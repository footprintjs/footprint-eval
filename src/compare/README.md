# compare

Two versions of an agent on the same questions: what broke, what was fixed, and where it started. Both are judged with the flowchart of [`judge`](../judge).

Honesty and the strategies you bring are compared column by column (`columns.ts`). They never change what broke, and the more of them there are, the more uneven a change must be before it counts as more than luck.

Shares are compared, not the worst run, so more runs on one side do not make it look worse. A case that broke is compared with the old runs that were right, so a fault that showed now and then before does not pass for noise.

<!-- Made from the code by `npm run readmes`. Do not edit. -->

## Its flowcharts

### Compare two versions

```mermaid
flowchart TD
step_start["Take the runs of both versions"]
step_start --> step_before
step_before["Judge the old version"]
step_before --> step_after
step_after["Judge the new version"]
step_after --> step_part_ways
step_part_ways["Find where the versions part ways"]
step_part_ways --> step_each
step_each["What changed in each case?"]
step_each --> step_repeats
step_repeats["Find places that broken cases share"]
```

What every step does:

- **Take the runs of both versions**: The same questions, asked to the old agent and to the new one.
- **Find where the versions part ways**: For every case, the first step at which the two really differ. What also differs between old runs is noise.
- **What changed in each case?**: Each case on its own, and whether luck alone could explain it.
- **Find places that broken cases share**: One place for several broken cases points to one cause.

Steps that are a flowchart of their own:

- **Judge the old version**
- **Judge the new version**

### What changed in one case

```mermaid
flowchart LR
step_pair["Put the two results side by side"]
step_pair --> step_change
step_change["What changed?"]
step_change --> step_broke
step_broke["broke"]
step_change --> step_fixed
step_fixed["fixed"]
step_change --> step_still_right
step_still_right["still right"]
step_change --> step_still_wrong
step_still_wrong["still wrong"]
step_change --> step_cannot_tell
step_cannot_tell["cannot tell"]
```

What every step does:

- **Put the two results side by side**: How often each version was right about this question.
- **What changed?**: Take the first rule that fits.
- **broke**: The case is right less often than before.
- **fixed**: The case is right more often than before.
- **still right**: The case is right in every run of both versions.
- **still wrong**: The case is wrong as often as before.
- **cannot tell**: The case cannot be compared: too little was judged to tell.

<!-- Until here. -->
