/** An AI judges how helpful and polite the answers are. The model is pretended here, so it is free: npx tsx examples/aiJudge.ts */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { mock } from 'agentfootprint/providers';

import { aiJudge, helpful, meaning, type JudgeColumn } from '../src/aiJudge/index.js';
import { evaluate, evaluationText } from '../src/index.js';
import { cases, runsOf } from './siteAgent.js';

/** A column of your own is only words. */
export const nextStep: JudgeColumn = {
  name: 'next step',
  asks: 'When it has no answer, does it say what the person can do next?',
  good: 'It gives the answer, or a next step.',
  bad: 'It has no answer and no next step.',
};

/** Stands in for a real model. It only looks for a few words, so its verdicts are worth nothing. */
export const pretendedModel = mock({
  thinkingMs: 0,
  respond: ({ systemPrompt = '', messages }) => {
    const lost = messages[0]!.content.includes('no record') && systemPrompt.includes('next step');
    return JSON.stringify(lost ? { why: 'it does not say where else to look', verdict: 'bad' } : { why: 'it says what was asked', verdict: 'good' });
  },
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const savedIn = mkdtempSync(join(tmpdir(), 'verdicts-'));
  // A real one: provider: anthropic(), model: 'claude-sonnet-5-6', price: { input: 2, output: 10 }
  const judge = aiJudge({ provider: pretendedModel, model: 'pretended', price: { input: 2, output: 10 }, limit: 1, savedIn });
  const evaluation = await evaluate({ cases, runs: await runsOf('hides'), strategies: [judge(helpful), judge(meaning), judge(nextStep)] });
  console.log(evaluationText(evaluation));
  console.log('\nWhat it would have cost:', judge.spent());
  rmSync(savedIn, { recursive: true });
}
