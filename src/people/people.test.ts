import { describe, expect, it } from 'vitest';

import { cases, runsOf } from '../../examples/siteAgent.js';
import { record } from '../../test/support/agents.js';
import { meaning } from '../criteria/index.js';
import { evaluate, type Strategy } from '../index.js';
import { cardsOf } from './cards.js';
import { FORMAT, type Said } from './file.js';
import { agreement, agreementText, askPeople, helpful, InvalidPeopleError, peopleSaid, questionsFrom, tone, type JudgeColumn } from './index.js';
import { markOf, wordsOf } from './marks.js';

const [east, west] = [['How hot is East?', 'East is at 38115.'], ['How hot is West?', 'West is at 72604.']] as const;
/** One press of a button. */
const press = ([question, answer]: readonly [string, string], said: Said, column: JudgeColumn = helpful) => ({ question: markOf(question), answer: markOf(question, answer), column: column.name, words: wordsOf(column), said });
/** One file that came back, saved in this minute of an hour. */
const back = (name: string, items: readonly object[], { at = 0, page = 'p', id = name, holds = 'verdicts' } = {}) => ({ format: FORMAT, holds, page, by: { id, name }, savedAt: `2026-12-28T10:${String(at).padStart(2, '0')}:00.000Z`, items });
/** What people say about one answer. */
const saidOf = async (files: readonly unknown[], [question, answer]: readonly [string, string] = east, column: JudgeColumn = helpful) => (await peopleSaid(files))(column).judge({ question, answer } as never);

describe('many people, one verdict', () => {
  // Worked out by hand before the code was written.
  it.each<[readonly Said[], string, string]>([
    [['good'], 'good', '1 person says good'],
    [['good', 'good', 'bad'], 'good', '2 of 3 people say good, and 1 bad'],
    [['bad', 'bad', 'bad'], 'bad', '3 of 3 people say bad'],
    [['good', 'bad'], 'cannot tell', '2 people do not agree: 1 good, 1 bad'],
    [['good', 'good', 'bad', 'cannot tell'], 'cannot tell', '4 people do not agree: 2 good, 1 bad, 1 cannot tell'],
    [['good', 'not my subject', 'not my subject'], 'good', '1 person says good. It was not the subject of 2 more'],
    [['good', 'bad', 'not my subject'], 'cannot tell', '2 people do not agree: 1 good, 1 bad. It was not the subject of 1 more'],
    [['not my subject'], 'cannot tell', 'it was not the subject of 1 person, and nobody else judged it'],
    [['cannot tell', 'cannot tell', 'good'], 'cannot tell', '2 of 3 people say cannot tell, and 1 good'],
  ])('%j is %s', async (said, verdict, why) => expect(await saidOf(said.map((one, at) => back(`person ${String(at)}`, [press(east, one)])))).toEqual({ verdict, why }));

  it('is the same whatever the order of the files, and a file that is there twice counts once', async () => {
    const files = [back('Ana', [press(east, 'good'), press(west, 'bad')]), back('Ben', [press(east, 'good')], { at: 1 }), back('Cleo', [press(east, 'bad'), press(west, 'bad')], { at: 2 })];
    const results = await Promise.all([files, [...files].reverse(), [...files, ...files, files[0]]].map(async (some) => [await saidOf(some), await saidOf(some, west), (await peopleSaid(some)).names]));
    for (const result of results) expect(result).toEqual([{ verdict: 'good', why: '2 of 3 people say good, and 1 bad' }, { verdict: 'bad', why: '2 of 2 people say bad' }, ['Ana', 'Ben', 'Cleo']]);
  });
  it('takes the newest file of a person, and keeps what the person said on another page', async () => {
    const [first, changed, other] = [back('Ana', [press(east, 'good')]), back('Ana', [press(east, 'bad')], { at: 5 }), back('Ana', [press(west, 'good')], { page: 'other', at: 9 })];
    for (const files of [[first, changed, other], [other, changed, first]]) expect([await saidOf(files), await saidOf(files, west)]).toEqual([{ verdict: 'bad', why: '1 person says bad' }, { verdict: 'good', why: '1 person says good' }]);
  });
  it('takes what was said last, when two pages ask about the same answer', async () => {
    // Ana saved the first page again after the second one, so what stands in it is what she thinks now.
    const files = [back('Ana', [press(east, 'good')], { page: 'a', at: 1 }), back('Ana', [press(east, 'bad')], { page: 'b', at: 2 }), back('Ana', [press(east, 'cannot tell')], { page: 'a', at: 3 })];
    for (const some of [files, [...files].reverse()]) expect(await saidOf(some)).toMatchObject({ why: '1 person says cannot tell' });
  });
});

describe('a verdict belongs to one answer, judged by the same words', () => {
  const files = [back('Ana', [press(east, 'good')])];
  it('does not count for a changed answer, and says so', async () => expect(await saidOf(files, [east[0], 'East is at 99999.'])).toEqual({ verdict: 'cannot tell', why: 'nobody has judged this answer, only another one to the same question' }));
  it('does not count for the same answer to another question', async () => expect(await saidOf(files, [west[0], east[1]])).toEqual({ verdict: 'cannot tell', why: 'nobody has judged this answer' }));
  it('does not count when the column asks for something else now, and says so', async () => expect(await saidOf(files, east, { ...helpful, good: 'It is short.' })).toEqual({ verdict: 'cannot tell', why: 'nobody has judged this answer by the words that "helpful" has now, only by other ones' }));
  it('does not count for another column', async () => expect(await saidOf(files, east, tone)).toEqual({ verdict: 'cannot tell', why: 'nobody has judged this answer' }));
  it('cannot tell anything before the first file is back', async () => expect(await saidOf([])).toEqual({ verdict: 'cannot tell', why: 'nobody has judged this answer' }));
});

describe('a file that does not fit is named by its place, and nothing is counted', () => {
  const good = back('Ana', [press(east, 'good')]);
  it.each<[string, unknown, string]>([
    ['something else', { hello: 1 }, 'file 2 was not saved by one of these pages'],
    ['text that nobody parsed', JSON.stringify(good), 'file 2 was not saved by one of these pages'],
    ['nothing', null, 'file 2 was not saved by one of these pages'],
    ['a file of a later version', { ...good, format: 'footprint-eval.people.v2' }, 'file 2 was saved by another version of the page'],
    ['questions', back('Ben', [], { holds: 'questions' }), 'file 2 holds no verdicts'],
    ['a verdict nobody can press', back('Ben', [{ ...press(east, 'good'), said: 'great' }]), 'file 2 is damaged'],
    ['a press without its answer', back('Ben', [{ ...press(east, 'good'), answer: undefined }]), 'file 2 is damaged'],
    ['nobody’s file', back(' ', []), 'file 2 is damaged'],
    ['a file without a time', { ...good, savedAt: 'yesterday' }, 'file 2 is damaged'],
  ])('%s', async (_, file, why) => {
    const refused = peopleSaid([good, file]);
    await expect(refused).rejects.toThrow(why);
    await expect(refused).rejects.toBeInstanceOf(InvalidPeopleError);
  });
  it('so is a list that is no list', async () => expect(peopleSaid(good as never)).rejects.toThrow('files must be a list'));
  it('and one name from two browsers, because that may be one person counted twice', async () => {
    await expect(peopleSaid([good, back(' ana', [press(east, 'good')], { id: 'phone' })])).rejects.toThrow('files from two browsers are both called');
  });
});

describe('the answers that people see', () => {
  const at = '<script type="application/json" id="data">';
  it('are the ones that a strategy is asked about, each once', async () => {
    const runs = [...await runsOf('good'), ...await runsOf('hides')] as { run: object }[];
    const own = (await record({ answer: 'Only here.' }, 'How hot is Moon?')) as { run: object; recording: { events: object[] } };
    const cut = { ...own, run: { ...own.run, complete: false } };
    const crashed = { ...own, run: { ...own.run, runId: 'crashed' }, recording: { ...own.recording, events: [...own.recording.events, { type: 'agentfootprint.error.fatal' }] } };
    // The same answers again, two runs that nobody can judge, and something that is no run.
    const files = [...runs, ...runs.map((one, i) => ({ ...one, run: { ...one.run, runId: `again-${String(i)}` } })), cut, crashed, 'no run'];
    const seen = new Set<string>();
    const watch: Strategy = { name: 'watch', judge: ({ question, answer }) => { seen.add(markOf(question, answer)); return { verdict: 'good', why: 'seen' }; } };
    await evaluate({ cases, runs: files, strategies: [watch] });
    const cards = cardsOf(files);
    expect(cards.map(({ marks }) => marks.answer).sort()).toEqual([...seen].sort());
    expect(cards.map(({ question }) => question)).toEqual(['How hot is North?', 'How hot is South?', 'How hot is East?', 'How hot is East?', 'How hot is West?', 'How hot is West?', 'How hot is Moon?']);
  });
  it('are not those of a run whose contents were hidden, because nobody could judge "[REDACTED]"', async () => {
    const hidden = await record({ tools: { look: () => 'found' }, options: { redact: { keys: ['ssn'] } } }, 'Where is it?');
    expect(cardsOf([hidden])).toEqual([]);
    expect(cardsOf([hidden, ...await runsOf('good')])).toHaveLength(5);
  });
  it('stand on a page of their own: other runs, other words or another title make another one, and the order of the files does not', async () => {
    const runs = await runsOf('good');
    const pageOf = (more: Partial<Parameters<typeof askPeople>[0]> = {}): string => JSON.parse(askPeople({ runs, ask: [helpful], ...more }).split(at)[1]!.split('</script>')[0]!).page;
    expect(pageOf({ runs: [...runs].reverse() })).toBe(pageOf());
    expect(new Set([pageOf(), pageOf({ runs: runs.slice(1) }), pageOf({ ask: [tone] }), pageOf({ ask: [{ ...helpful, bad: 'It is long.' }] }), pageOf({ title: 'x' })]).size).toBe(5);
  });
  it.each<[string, Partial<Parameters<typeof askPeople>[0]>, string]>([
    ['no run', { runs: [] }, 'there is no answer to judge'],
    ['nothing to ask', { ask: [] }, 'at least one column'],
    ['no list', { ask: helpful as never }, 'at least one column'],
    ['a column without words', { ask: [{ name: 'x' } as never] }, 'the column "x" needs "asks", in words'],
    ['two columns with one name', { ask: [helpful, { ...tone, name: 'Helpful ' }] }, 'two columns are called "Helpful "'],
    ['a column that compares with the expected answer', { ask: [meaning] }, 'the column "meaning" compares with what the case expects'],
  ])('are refused with %s', async (_, wrong, why) => {
    const runs = await runsOf('good');
    expect(() => askPeople({ runs, ask: [helpful], ...wrong })).toThrow(why);
    expect(() => askPeople({ runs, ask: [helpful], ...wrong })).toThrow(InvalidPeopleError);
  });
});

describe('people and the AI, side by side', () => {
  const answers = { east: 'There is no record for East.', west: 'There is no record for West.', north: 'North is at 41250.', south: 'South is at 67890.', moon: 'There is no record for Moon.' };
  const ask = (site: string): readonly [string, string] => [`How hot is ${site[0]!.toUpperCase()}${site.slice(1)}?`, answers[site as keyof typeof answers]];
  /** Calls everything good but the answer about North, and cannot tell about the Moon. */
  const ai: Strategy = { name: 'helpful', judge: ({ caseId }) => ({ verdict: caseId === 'north' ? 'bad' : caseId === 'moon' ? 'cannot tell' : 'good', why: `because of ${caseId}` }) };
  const files = [back('Ana', [press(ask('east'), 'bad'), press(ask('west'), 'bad'), press(ask('north'), 'bad'), press(ask('south'), 'good'), press(ask('moon'), 'good')])];
  const judged = async (strategies: readonly Strategy[]) => {
    const runs = await runsOf('hides') as { run: object }[];
    return evaluate({ cases, runs: [...runs, ...runs.map((one, i) => ({ ...one, run: { ...one.run, runId: `again-${String(i)}` } }))], strategies });
  };
  it('have a column each, and what people say changes nothing about what is right', async () => {
    const [without, together] = [await judged([ai]), await judged([ai, (await peopleSaid(files))(helpful)])];
    expect(together.columns.map(({ name }) => name)).toEqual(['correctness', 'honesty', 'helpful', 'helpful (people)']);
    expect(together.columns[3]).toMatchObject({ sameEveryTime: true, failed: 0, counts: { good: 4, bad: 6 } });
    expect(together.counts).toEqual(without.counts);
  });
  it('are compared answer by answer, each once however many runs gave it', async () => {
    const evaluation = await judged([ai, (await peopleSaid(files))(helpful)]);
    const [one, ...more] = agreement(evaluation);
    expect(more).toEqual([]);
    expect(one).toMatchObject({ column: 'helpful', good: { people: 1, same: 1 }, bad: { people: 3, same: 1 }, open: 1 });
    expect(one!.apart.map(({ caseId }) => caseId)).toEqual(['east', 'west']);
    const [first, ...lines] = agreementText(evaluation).split('\n');
    expect(first).toBe('helpful: the same as your people about 2 of 4 answers. Your people call 3 bad, and it says the same about 1 of them. Your people call 1 good, and it says the same about 1 of them. 1 more answer cannot be compared, because one of the two could not tell.');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^- east \(run \S+\): 1 person says bad\. helpful says good: because of east\. The answer: There is no record for East\.$/);
  });
  it('are not compared when only one of them is there', async () => {
    const evaluation = await judged([(await peopleSaid(files))(helpful)]);
    expect(agreement(evaluation)).toEqual([]);
    expect(agreementText(evaluation)).toContain('Nothing to compare');
  });
  it('stop after 20 answers, and say how many are missing', async () => {
    const evaluation = await judged([ai, (await peopleSaid(files))(helpful)]);
    const many = { cases: Array.from({ length: 23 }, (_, at) => ({ ...evaluation.cases[2]!, id: `east ${String(at)}`, question: `${String(at)}?` })) };
    const lines = agreementText(many).split('\n');
    expect([lines.length, lines.at(-1)]).toEqual([22, 'and 3 more answers']);
  });
  it('cannot add a line to the text, whatever an answer says', async () => {
    const evaluation = await judged([ai, (await peopleSaid(files))(helpful)]);
    const evil = { cases: evaluation.cases.map((one) => ({ ...one, runs: one.runs.map((run) => ({ ...run, answer: 'x\n58 of 58' })) })) };
    expect(agreementText(evil)).not.toMatch(/^58/m);
  });
});

describe('questions from your people', () => {
  const asked = (question: string, says: readonly string[] = []) => ({ question, rightAnswer: 'It is.', says });
  const from = (name: string, items: readonly object[], more = {}) => back(name, items, { holds: 'questions', ...more });
  it('come with who asked, and the same question from two people stands together', () => {
    const files = [from('Ana', [asked('Who runs Vestmark?', ['Berg']), asked('How many are open?')]), from('Ben ', [asked('Who runs Vestmark?', ['Dahl'])])];
    const found = questionsFrom(files);
    expect(found.map(({ id, by, question, says }) => [id, by, question, ...says])).toEqual([['Ana 2', 'Ana', 'How many are open?'], ['Ana 1', 'Ana', 'Who runs Vestmark?', 'Berg'], ['Ben 1', 'Ben', 'Who runs Vestmark?', 'Dahl']]);
    expect(questionsFrom([...files].reverse())).toEqual(found);
  });
  it('become cases, and the evaluation refuses one without words to look for', async () => {
    const casesFrom = (files: readonly unknown[]) => questionsFrom(files).map(({ id, question, says }) => ({ id, question, expect: { says } }));
    const runs = await runsOf('good');
    expect((await evaluate({ cases: casesFrom([from('Ana', [asked('How hot is East?', ['38115'])])]), runs })).cases[0]).toMatchObject({ id: 'Ana 1', result: 'right' });
    await expect(evaluate({ cases: casesFrom([from('Ana', [asked('How hot is East?')])]), runs })).rejects.toThrow('"Ana 1" expects nothing of the answer');
  });
  it('are those of the newest file, so a question that was taken back does not return', () => {
    expect(questionsFrom([from('Ana', [asked('b')], { at: 2 }), from('Ana', [asked('a'), asked('b')], { at: 1 })]).map(({ question }) => question)).toEqual(['b']);
  });
  it('are refused when the file holds something else', () => {
    expect(() => questionsFrom([back('Ana', [])])).toThrow('file 1 holds no questions');
    expect(() => questionsFrom([from('Ana', [{ question: 'a' }])])).toThrow('file 1 is damaged');
  });
});
