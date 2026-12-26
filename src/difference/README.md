# difference

Finds the first step at which a new version really differs from the old one.

What counts as noise is measured: every field that differs between two runs of the old version at the same step. Another step, tool or row that changes proves nothing about this one. More old runs show more noise. When nothing else differs, the changing places are named, because a real change can hide there. Streamed pieces and AgentFootprint's own counts of time and size are left out by name, like its call ids, because two runs can agree on them by chance. Uses no other folder.
