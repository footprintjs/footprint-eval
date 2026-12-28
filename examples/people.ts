/**
 * Ask people, in two steps, both free.
 * npx tsx examples/people.ts                                   writes the two pages and says where they are
 * npx tsx examples/people.ts ~/Downloads/verdicts-*.json       reads the files that came back
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { evaluate, evaluationText, type Strategy } from '../src/index.js';
import { agreementText, askForQuestions, askPeople, helpful, peopleSaid, type JudgeColumn } from '../src/people/index.js';
import { cases, runsOf } from './siteAgent.js';

/** Something that only a person who knows the subject can say. */
const trueToMe: JudgeColumn = {
  name: 'true',
  asks: 'Is it true, as far as you know?',
  good: 'It fits what you know.',
  bad: 'You know that it is wrong.',
  cannotTell: 'You know the subject, but not this.',
};
/** Stands in for an AI judge, so that this is free. A real one is `aiJudge` from `footprint-eval/ai-judge`. */
const pretendedAi: Strategy = { name: 'helpful', judge: ({ answer }) => ({ verdict: 'good', why: `it answers in ${String(answer.length)} letters` }) };

const [runs, files] = [await runsOf('hides'), process.argv.slice(2)];
if (files.length === 0) {
  const folder = join(tmpdir(), 'footprint-eval-people');
  mkdirSync(folder, { recursive: true });
  const [verdicts, questions] = [join(folder, 'verdicts.html'), join(folder, 'questions.html')];
  writeFileSync(verdicts, askPeople({ title: 'How good are the answers about the sites?', runs, ask: [helpful, trueToMe] }));
  writeFileSync(questions, askForQuestions({ title: 'What do you ask about the sites?' }));
  console.log(`Open these two in your browser:\n${verdicts}\n${questions}`);
} else {
  const people = await peopleSaid(files.map((file): unknown => JSON.parse(readFileSync(file, 'utf8'))));
  const evaluation = await evaluate({ cases, runs, strategies: [pretendedAi, people(helpful), people(trueToMe)] });
  console.log(`From: ${people.names.join(', ')}\n\n${evaluationText(evaluation)}\n\n${agreementText(evaluation)}`);
}
