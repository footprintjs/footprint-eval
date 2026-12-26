# wording

Does a text contain a phrase? Whole words and whole numbers only, so `41250` is not found in `412500`.

`plain.ts` brings both sides to one spelling first: case, accents, digits of other scripts, minus signs, `41,250`, and JSON.

It reads words, not meaning. "It is not at 41250" contains `41250`. Uses no other folder.
