import { describe, expect, it } from 'vitest';

import { mentions, sameWords } from './index.js';

describe('mentions', () => {
  it.each([
    ['North is at 41250.', '41250'],
    ['North is at 41,250 degrees', '41250'],
    ['North is at 41250', '41,250'],
    ['It costs 1,234,567 in all', '1234567'],
    ['NORTH  is\nfine', 'north is fine'],
    ['It can’t be', "can't"],
    ['from 3 to 5.', '5'],
    ['the range 3-5', '5'],
    ['up by 12%', '12%'],
    ['minus -5 it is', '-5'],
    ['a+b (sum)', '(sum)'],
    ['It is \u22125 degrees.', '-5'],
    ['It is \u20135 degrees.', '-5'],
    ['{"heat":[38115,41250]}', '41250'],
    ['[5,120]', '5'],
    ['{"note":"caf\\u00e9"}', 'café'],
    ['Heat: 38115,41250', '38115'],
    ['Heat: 38115,41250', '41250'],
    ['It is 41\u00a0250', '41250'],
    ['{not json} 5', '5'],
    ['答案是北京的温度最高', '北京'],
    ['北京的温度是41250度', '41250'],
    ['東京は暑い', '東京'],
    ['서울은 덥다', '서울'],
    ['กรุงเทพร้อน', 'กรุงเทพ'],
    ['तापमान ४१२५० है', '41250'],
    ['cafe\u0301 is open', 'café'],
    // JSON, as a whole answer, in a code fence and inside a sentence.
    [String.raw`{"note":"was\n412"}`, '412'],
    [String.raw`{"note":"was\t412"}`, '412'],
    [String.raw`{"note":"was\r412"}`, '412'],
    ['{"heat":412,"heat":5}', '412'],
    ['{"id":12345678901234567890}', '12345678901234567890'],
    [String.raw`{"note":"the \"East\" site"}`, '"East"'],
    ['Here:\n```json\n{"ids":[381,412]}\n```', '412'],
    ['The sites are [381,412].', '412'],
    ['He said "no" {"ids":[381,412]} and [left', '412'],
    [String.raw`Result: {"note":"was\n412"}.`, '412'],
    ['[1,234 items]', '1234'],
    [String.raw`{"answer":"{\"ids\":[381,412]}"}`, '412'],
    ['see { for the 5" pipe: {"note":"was\\n412"}', '412'],
    ['['.repeat(100) + ' {"ids":[381,412]}', '412'],
    ['['.repeat(150) + '381,412' + ']'.repeat(150), '412'],
    [String.raw`{note: "was\n412"}`, '412'],
    [String.raw`cut off: {"note":"was\n412`, '412'],
    ['{"site":"East","heat":38115}', '"site":"East","heat":38115'],
    ['{"site":"East","heat":38115}', '{ "heat": 38115 }'.slice(2, -2)],
    ['{ "site": "East" }', '{"site":"East"}'],
  ])('%j contains %j', (text, phrase) => expect(mentions(text, phrase)).toBe(true));

  it.each([
    ['North is at 412500', '41250'],
    ['North is at 141250', '41250'],
    ['It is 1.5', '5'],
    ['It is 5.1', '5'],
    ['It is -5', '5'],
    ['Northern sites', 'North'],
    ['site4', '4'],
    ['anything', ''],
    ['anything', '  '],
    ['a.b', 'axb'],
    ['It is \u22125 degrees.', '5'],
    ['the range 3-5', '-5'],
    ['It is 12.5', '.5'],
    ['[5,120]', '5120'],
    ['北京的温度是141250度', '41250'],
    ['दिल्लीवाला', 'दिल्ली'],
    ['cafe\u0301', 'cafe'],
    ['The sites are [381,412].', '381412'],
    [String.raw`C:\temp`, 'emp'],
  ])('%j does not contain %j', (text, phrase) => expect(mentions(text, phrase)).toBe(false));
});

it('knows the same words in other clothes', () => {
  expect(sameWords('I  cannot say.', 'i cannot say.')).toBe(true);
  expect(sameWords('Yes.', 'No.')).toBe(false);
});
