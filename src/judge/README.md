# judge

One evaluation as a footprintjs flowchart: match runs to cases, judge every run on its own, sum up.

`rules.ts` is the judge, as a table. The first rule that fits decides, and "right" is a rule of its own, so a missing fact can never count as right. Every rule needs a test in `judge.test.ts` that notices when it is gone.
