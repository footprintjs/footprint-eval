/** Commas, stars and lines that can mean two things. */
import { describe, expect, it } from 'vitest';

import { mentions } from './index.js';

describe('commas and marks', () => {
  it.each([
    // Lists without spaces.
    ['Heats: 38115,412', '412'],
    ['Heats: 38115,412', '38115'],
    ['East,381,412', '381'],
    ['East,381,412', '412'],
    ["['x',381,412]", '412'],
    ['It costs 41,250, or so', '41250'],
    ['**381**,**412** are hot', '412'],
    ['**381**,412 are hot', '381'],
    ['381,__412__ are hot', '412'],
    ['**٣٨١**,**٤١٢**', '412'],
    ['__381__,412 are hot', '381'],
    ['**5**,East', '5,East'],
    // After a word this may be a list or one number. Nobody can tell, so both count.
    ['In total,41,250 people came.', '41250'],
    ['In total,41,250 people came.', 'total,41,250'],
    ['In total,41,250 people came.', '٤١٢٥٠'],
    ['East,381,412', '381,412'],
    // Marks that change the look of a text and not its words.
    ['**East**: 41250', 'East: 41250'],
    ['It is **41250**.', '41250'],
    ['There is *no* record', 'no record'],
    ['There is __no__ record', 'no record'],
    ['There is ***no*** record', 'no record'],
    ['Use x ** 2 + y ** 2', 'x ** 2'],
    ['the files *.ts and *.js', '*.ts and *.js'],
    // Stars that are part of the words.
    ['Run SELECT COUNT(*) FROM a UNION SELECT COUNT(*) FROM b', 'COUNT(*)'],
    ['Run SELECT a.*, b.* FROM a, b', 'a.*'],
    ['look in src/*.ts,*.js', 'src/*.ts'],
    ['Use **COUNT(*)** here', 'COUNT(*)'],
    ['Use **only** COUNT(*) or COUNT(*)', 'only COUNT(*)'],
    ['src/*.ts,*.js,41,250 lines', '*.js,41250'],
    ['call read_site_now', 'read_site_now'],
    ['the \u201cEast\u201d site', '"East" site'],
    ['a non\u2011stop flight', 'non-stop'],
  ])('%j contains %j', (text, phrase) => expect(mentions(text, phrase)).toBe(true));

  it.each([
    ['2**3** x', '23'],
    ['It is -**5** degrees', '5'],
    ['It is 1.**5** degrees', '5'],
    ['**41,250** people', '250'],
    ['In total, 41,250 people', '250'],
    ['Run COUNT(id) and COUNT(id)', 'COUNT(*)'],
    ['2 *3 * 4', '2 3 4'],
    ['2 * 3* 4', '2 3 4'],
    ['x_5_ is', 'x5'],
    ['x **3**4', '34'],
  ])('%j does not contain %j', (text, phrase) => expect(mentions(text, phrase)).toBe(false));
});
