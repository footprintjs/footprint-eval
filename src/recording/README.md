# recording

Turns one saved AgentFootprint run into the few facts an evaluation needs: the question, the model's own answer, the tools that worked, and whether the recording is whole.

AgentFootprint adds its honesty line below the answer. `answer.ts` takes it off again, with the model's text that the recording keeps. A tool that was refused, never started or reported a failure did not work. `tools.ts` also lists every call in order, and which calls the model asked for in the same reply.

A file it cannot judge is named with its reason, never skipped in silence. This version judges runs of one agent answering one question. Uses no other folder.
