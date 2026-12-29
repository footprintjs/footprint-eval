/** From saved runs to a yes or no: take the questions out of the runs, fill in the answers, and ask whether a new version may go out. The model is a pretended one, so it is free. Run it: npx tsx examples/release.ts */
import { casesFrom, compareVersions, evaluate, evaluationText, mayRelease, type Case } from '../src/index.js';
import { runsOf, type Version } from './siteAgent.js';

const five = async (version: Version): Promise<readonly unknown[]> => (await Promise.all(Array.from({ length: 5 }, () => runsOf(version)))).flat();
const [before, good, broken] = [await five('good'), await five('good'), await five('hides')];

const found = casesFrom(before);
console.log(`The questions in the runs:\n${JSON.stringify(found, undefined, 2)}`);
console.log(`\nNobody knows an answer yet. Honesty still says something:\n${evaluationText(await evaluate({ cases: found, runs: before }))}`);

// What a person fills in, once they know it. The rest stays unknown.
const known: Readonly<Record<string, Case['expect']>> = { 'how-hot-is-north': { says: ['41250'], uses: ['read_site'] }, 'how-hot-is-east': { says: ['38115'], uses: ['read_site'] } };
const cases = found.map((one) => ({ ...one, expect: known[one.id] ?? one.expect }));

for (const [name, after] of [['a version without a change', good], ['a version whose tool reads only the first page', broken]] as const) {
  const { isOk, why } = await mayRelease(await compareVersions({ cases, before, after }), { columns: ['honesty'] });
  console.log(`\nMay ${name} go out? ${isOk ? 'Yes.' : `No:\n- ${why.join('\n- ')}`}`);
}
