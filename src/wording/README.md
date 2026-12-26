# wording

Does a text contain a phrase? Whole words and whole numbers only, so `41250` is not found in `412500`.

`plain.ts` brings both sides to one spelling first: case, accents, quotes, bold, hyphens, digits of other scripts, minus signs and `41,250`. `json.ts` finds JSON anywhere in the text, also inside a text in JSON, and lays it out, so that `[381,412]` is two numbers. Some texts can be read in two ways: `total,41,250` may be a list or one number, and the stars in `src/*.ts,*.js` may be marks or part of the words. One of the ways is enough.

It reads words, not meaning. "It is not at 41250" contains `41250`. Uses no other folder.
