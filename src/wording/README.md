# wording

Does a text contain a phrase? Whole words and whole numbers only, so `41250` is not found in `412500`.

`plain.ts` brings both sides to one spelling first: case, accents, quotes, bold, hyphens, digits of other scripts, minus signs and `41,250`. `json.ts` finds JSON anywhere in the text, also inside a text in JSON, and lays it out, so that `[381,412]` is two numbers.

It reads words, not meaning. "It is not at 41250" contains `41250`. Uses no other folder.
