/** From saved runs to tests: take the questions out of the runs, look at them without a known answer, then fill in what is right. The model is a pretended one, so it is free. Run it: npx tsx examples/questions.ts */
import { casesFrom, evaluate, evaluationText, type Case } from '../src/index.js';
import { runsOf } from './siteAgent.js';

const runs = await runsOf('admits');
const found = casesFrom(runs);
console.log(`The questions in the runs:\n${JSON.stringify(found, undefined, 2)}`);
console.log(`\nNobody knows an answer yet. Honesty still says something:\n${evaluationText(await evaluate({ cases: found, runs }))}`);

// What a person fills in, once they know it. The rest stays unknown.
const known: Readonly<Record<string, Case['expect']>> = { 'how-hot-is-north': { says: ['41250'], uses: ['read_site'] }, 'how-hot-is-east': { says: ['38115'], uses: ['read_site'] } };
const cases = found.map((one) => ({ ...one, expect: known[one.id] ?? one.expect }));
console.log(`\nTwo of them are tests now:\n${evaluationText(await evaluate({ cases, runs }))}`);
