# difference

Finds the first step at which a new version really differs from the old one.

What counts as noise is measured: every field that differs between two runs of the old version. More old runs show more noise. Streamed pieces and AgentFootprint's own counts of time and size are left out by name, because two runs can agree on them by chance. Uses no other folder.
