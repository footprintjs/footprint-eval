/** Several ways to judge the same runs, side by side. Run it: npx tsx examples/strategies.ts */
import { pathToFileURL } from 'node:url';

import { evaluate, evaluationText, type Strategy } from '../src/index.js';
import { cases, runsOf } from './siteAgent.js';

/** A fixed rule of your own. */
export const short: Strategy = {
  name: 'short',
  sameEveryTime: true,
  judge: ({ answer }) => ({ verdict: answer.length <= 25 ? 'good' : 'bad', why: `${String(answer.length)} characters, at most 25 wanted` }),
};

/** Stands in for the call to your model, so that this example is free. A real one goes over the network with your key, and costs money. */
const askMyModel = async (prompt: string): Promise<string> => JSON.stringify(prompt.includes('no record') ? { verdict: 'bad', why: 'it does not say where else to look' } : { verdict: 'good', why: 'it says what was asked' });

/** An AI judge. The library gives it the run and takes its verdict; the model, the prompt and the bill are yours. */
export const helpful: Strategy = {
  name: 'helpful',
  judge: async ({ question, answer }) =>
    JSON.parse(await askMyModel(`Is this answer helpful? Reply as {"verdict": "good" | "bad" | "cannot tell", "why": "..."}.\nQuestion: ${question}\nAnswer: ${answer}`)),
};

/** What a person wrote down earlier, by question. For real runs, use the id of the run. */
const notes: Readonly<Record<string, { readonly verdict: 'good' | 'bad'; readonly why: string }>> = { north: { verdict: 'good', why: 'friendly enough' } };
export const tone: Strategy = {
  name: 'tone',
  sameEveryTime: true,
  judge: ({ caseId }) => notes[caseId] ?? { verdict: 'cannot tell', why: 'nobody has read it yet' },
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const evaluation = await evaluate({ cases, runs: await runsOf('hides'), strategies: [short, helpful, tone] });
  console.log(evaluationText(evaluation));
  console.log(`\nWhy moon?\n${evaluation.why('moon').join('\n')}`);
}
