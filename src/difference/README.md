# difference

Finds the first step at which a new version really differs from the old one.

What counts as noise is measured: every field that differs between two runs of the old version at the same step. Another step, tool or row that changes proves nothing about this one. More old runs show more noise. Changing places that come before the first difference are named, because a real change can hide there. A text that holds JSON is compared field by field, unless reading it would lose something. A difference after the last call of the model is marked, because it is the answer or follows from it. Names out of a file are quoted unless they are plain. Streamed pieces and AgentFootprint's own counts of time, size and money are left out by name, like its call ids, because two runs can agree on them by chance. A model's thoughts, and the traces of them that `steps.ts` lists, are left out by name too, because it decides anew before each call whether to think. Uses no other folder.
