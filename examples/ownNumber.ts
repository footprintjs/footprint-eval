/** A number of your own beside the verdict: how many of the right notes reached the model. Two rules for choosing a note are compared by it. The model is a pretended one, so it is free. Run it: npx tsx examples/ownNumber.ts */
import { changesText, compareVersions, evaluate, evaluationText, type Strategy } from '../src/index.js';
import { buildAgent, newest, sameWords } from './noteAgent.js';
import { saved } from './saved.js';

const cases = [
  { id: 'sent', question: 'When was refund A-1042 sent?', expect: { says: ['24 December'] } },
  { id: 'bank', question: 'Until when is the bank closed?', expect: { says: ['2 January'] } },
  { id: 'parking', question: 'When does parking open?', expect: { says: ['at 8'] } },
];
const fiveOf = (rule: typeof newest): Promise<readonly unknown[]> => Promise.all(Array.from({ length: 5 }, () => cases).flat().map(({ question }) => saved(buildAgent(rule), question)));

/** Counts the notes that hold the right answer, among those that were handed to the model. */
const notes: Strategy = {
  name: 'notes',
  sameEveryTime: true,
  number: { unit: 'of the right notes', better: 'more' },
  judge: ({ recording, expect }) => {
    const added = recording.events.filter(({ type }) => type === 'agentfootprint.context.injected').map(({ payload }) => payload as { readonly source: string; readonly rawContent: string });
    const given = added.filter(({ source }) => source === 'rag').map(({ rawContent }) => rawContent);
    const right = given.filter((note) => (expect.says ?? []).some((words) => note.includes(String(words)))).length;
    return { verdict: right > 0 ? 'good' : 'bad', why: `${String(right)} of ${String(given.length)} notes that the model got hold the answer`, number: right };
  },
};

const [old, mine] = [await fiveOf(newest), await fiveOf(sameWords)];
console.log(evaluationText(await evaluate({ cases, runs: old, strategies: [notes] })));
console.log(`\n${changesText(await compareVersions({ cases, before: old, after: mine, strategies: [notes] }))}`);
