# compare

Two whole evaluations inside one footprintjs flowchart. For each case: how many runs were right before and now, what changed, whether that may be chance, where it started, and which honesty warnings are new. Then `patterns` looks for a shared cause.

Honesty and the strategies you bring are compared column by column (`columns.ts`). They never change what broke, and the more of them there are, the more uneven a change must be before it counts as more than luck.

Shares are compared, not the worst run, so more runs on one side do not make it look worse. A case that broke is compared with the old runs that were right, so a fault that showed now and then before does not pass for noise.
