<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# oneTurn

Lets an agent answer once, and gives back the recording as AgentFootprint would save it. A turn that failed is saved too.

It knows nothing of questions, people or versions. Whoever uses it can spend money, because an agent calls its model.

Uses no other folder. Used by [`run`](../run), [`talk`](../talk).

## What it offers

- **`recorded`** ([recorded.ts](recorded.ts)): One turn, saved as `persistRecording` would write it.

Types: [`Turn`](recorded.ts)
