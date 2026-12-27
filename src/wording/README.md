<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# wording

Does a text contain this phrase or number? Whole words and whole numbers only, so `41250` is not found in `412500`.

Both sides are brought to one spelling first: case, accents, quotes, bold, hyphens, digits of other scripts, minus signs and `41,250`. JSON anywhere in the text is laid out, also inside a text in JSON, so that `[381,412]` is two numbers. Some texts can be read in two ways: `total,41,250` may be a list or one number, and the stars in `src/*.ts,*.js` may be marks or part of the words. One of the ways is enough.

It reads words, not meaning. "It is not at 41250" contains `41250`.

Uses no other folder. Used by [`expectation`](../expectation), [`judge`](../judge).

## What it offers

- **`mentions`** ([mentions.ts](mentions.ts)): Does `text` contain `phrase` as a whole?
- **`sameWords`** ([mentions.ts](mentions.ts)): The same answer in other clothes: used to notice an agent that always says one thing.

## What works inside

- **`laidOut`** ([json.ts](json.ts)): Lays out every piece of JSON in a text: the whole answer, a code fence, or a list inside a sentence.
- **`spelled`** ([plain.ts](plain.ts)): One spelling for things that mean the same: case, spaces, accents, quotes, bold, hyphens, digits, minus signs, JSON, and the comma in 41,250.
- **`plain`** ([plain.ts](plain.ts)): The text in its first spelling, for a plain comparison.

Types: [`Way`](plain.ts)
