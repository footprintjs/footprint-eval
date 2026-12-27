# judge

One evaluation as a footprintjs flowchart: match runs to cases, judge every run on its own, let every strategy look at every run that has an answer, sum up.

The honesty check is the only part that needs AgentFootprint, so it is loaded in the first step, when there is a run to look at (`facts.ts`).

`rules.ts` is the judge, as a table. The first rule that fits decides, and "right" is a rule of its own, so a missing fact can never count as right. Every rule needs a test in `judge.test.ts` that notices when it is gone.

Correctness and honesty are the first two columns, and every strategy you bring adds one (`columns.ts`). They only stand beside the result. No column can change it.
