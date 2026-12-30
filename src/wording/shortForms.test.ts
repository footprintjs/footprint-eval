/** An apostrophe inside a word: `it's`, `can't`, `O'Reilly`. */
import { describe, expect, it } from 'vitest';

import { mentions } from './index.js';

describe('the end of a short form is not a word', () => {
  it.each([
    // A size, a unit or a grade of one letter is what this is about.
    ["It's black, size M.", 'S'],
    ['It’s black, size M.', 'S'],
    ["The dress's price is 120.", 's'],
    ["I don't know the size.", 'T'],
    ["I'm not sure.", 'M'],
    ["I'd look again.", 'D'],
    ["They're here.", 're'],
    ["We've looked.", 've'],
    ["You'll see.", 'll'],
    ["The dress's size is M.", 'S size'],
    // The word before `n't` is another word.
    ["You can't cancel it.", 'can'],
    ["She won't say.", 'won'],
    ["I don't know.", 'Don'],
  ])('%j does not contain %j', (text, phrase) => expect(mentions(text, phrase)).toBe(false));

  it.each([
    ["It's size S.", 'S'],
    ["It's in 'S' and 'M'.", 'S'],
    ["It's in 'S' and 'M'.", 'M'],
    ["S, that's the size.", 'S'],
    ["尺码是'S'", 'S'],
    ["The S's price is 120.", 'S'],
    ["It's black.", 'it'],
    ["It's black.", "it's"],
    ["I'm here.", 'I'],
    ["They're here.", 'they'],
    ["You can't cancel it.", "can't"],
    ["You can't cancel it.", "you can't cancel"],
    ["Paris's streets", 'Paris'],
    ["The dress's size is M.", "dress's size"],
    ["Ask O'Brien.", 'Brien'],
    ["Il y a de l'eau.", 'eau'],
    ["Ask O'Brien.", "O'Brien"],
    ["Ask O'Reilly.", 'Reilly'],
    ["Ask Ben'tio.", 'Ben'],
    // Turkish parts a name or a letter from its ending this way.
    ["Bedeni S'dir.", 'S'],
    ["Ankara'da hava sıcak", 'Ankara'],
    ["rock 'n' roll", 'n'],
    ["the students' teacher", 'students'],
    ["the students' teacher", 'teacher'],
  ])('%j contains %j', (text, phrase) => expect(mentions(text, phrase)).toBe(true));
});
