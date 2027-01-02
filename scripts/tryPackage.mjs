/**
 * The package as a stranger gets it: installed in an empty folder, with every example checked and run there.
 * Run it after a build: npm pack --ignore-scripts, then
 * node scripts/tryPackage.mjs <the package> <a folder that is not there yet> [version of agentfootprint] [version of footprintjs]
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';

const [archive, folder, agentfootprint = '22', footprintjs = '17'] = process.argv.slice(2);
if (archive === undefined || folder === undefined) throw new Error('Name the package and a folder that is not there yet');
const app = resolve(folder);
const own = createRequire(import.meta.url); // the tools of this repository, so that the app installs only what a user installs
const timeout = 60_000; // what hangs is broken too
const run = (...args) => execFileSync(process.execPath, args, { cwd: app, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], timeout });

mkdirSync(app);
mkdirSync(join(app, 'examples'));
writeFileSync(join(app, 'package.json'), '{ "private": true, "type": "module" }');
execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', resolve(archive), `agentfootprint@${agentfootprint}`, `footprintjs@${footprintjs}`, '@types/node@22'], { cwd: app, stdio: 'inherit' });

const { name, version, exports } = JSON.parse(readFileSync(join(app, 'node_modules/footprint-eval/package.json'), 'utf8'));
const doors = Object.keys(exports).map((door) => name + door.slice(1));
for (const door of doors) run('--input-type=module', '--eval', `if (Object.keys(await import('${door}')).length === 0) throw new Error('${door} gives nothing')`);
console.log(`${name} ${version}: ${doors.join(', ')} open`);

// The examples name a door by its place in `src`. A user names it as the package does.
const examples = readdirSync('examples');
const doorAt = Object.fromEntries(Object.entries(exports).map(([door, { default: file }]) => [file.replace('./dist/', '../src/'), name + door.slice(1)]));
for (const file of examples) {
  const code = readFileSync(join('examples', file), 'utf8').replace(/'(\.\.\/src\/[^']+)'/g, (_, path) => {
    if (doorAt[path] === undefined) throw new Error(`examples/${file} uses ${path}, which is no door of the package`);
    return `'${doorAt[path]}'`;
  });
  writeFileSync(join(app, 'examples', file), code);
}

const checks = { module: 'NodeNext', moduleResolution: 'NodeNext', target: 'ES2022', lib: ['ES2022'], types: ['node'], strict: true, exactOptionalPropertyTypes: true, noUncheckedIndexedAccess: true, skipLibCheck: true, noEmit: true };
writeFileSync(join(app, 'tsconfig.json'), JSON.stringify({ compilerOptions: checks, include: ['examples'] }));
run(own.resolve('typescript/bin/tsc'), '-p', '.');
console.log('The types of the examples are right');

const tsx = ['--import', own.resolve('tsx')];
// AgentFootprint saves what a whole flowchart answered since 22.6.0. With an older one that example must say so, and not judge.
const [major, minor] = JSON.parse(readFileSync(join(app, 'node_modules/agentfootprint/package.json'), 'utf8')).version.split('.').map(Number);
const isOlder = major === 22 && minor < 6;
for (const file of examples.filter((one) => one !== 'dashboard.ts')) {
  if (isOlder && file === 'flowcharts.ts') {
    const { status, stderr } = spawnSync(process.execPath, [...tsx, join('examples', file)], { cwd: app, encoding: 'utf8', timeout });
    if (status === 0 || !stderr.includes('AgentFootprint saves that since 22.6.0')) throw new Error(`${file} does not say which AgentFootprint it needs: ${stderr}`);
    console.log(`${file} says that it needs a newer AgentFootprint`);
  } else console.log(`${file} ran and wrote ${run(...tsx, join('examples', file)).split('\n').length - 1} lines`);
}

// The dashboard serves its page until somebody ends it.
const board = spawn(process.execPath, [...tsx, 'examples/dashboard.ts'], { cwd: app, stdio: ['ignore', 'pipe', 'inherit'], timeout });
try {
  let url;
  for await (const line of createInterface({ input: board.stdout })) if ((url = /http:\S+/.exec(line)?.[0]) !== undefined) break;
  if (url === undefined) throw new Error('dashboard.ts ended without a page');
  const page = await fetch(url);
  const text = await page.text();
  if (!page.ok || !text.includes('First page only') || !text.includes('<script')) throw new Error('The dashboard gives no page');
  console.log(`dashboard.ts serves a page of ${text.length} letters`);
} finally {
  board.kill();
}
