/** Puts the program of every page into two files, together with the packages it needs. So the people who use a page install none of them. */
import { existsSync, readFileSync } from 'node:fs';

import { build } from 'esbuild';

/** Where a program goes in `dist`, and where it starts in `src`. */
const programs = { 'dashboard/app': 'dashboard/app/main.tsx', 'people/judge': 'people/app/judge.tsx', 'people/questions': 'people/app/questions.tsx' };

const optionsFor = (name, start) => ({
  entryPoints: { [name]: `src/${start}` },
  outdir: 'dist',
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'inline',
  logLevel: 'warning',
});

/** The license of every package that ends up in a page. It asks to be passed on with the code. */
function licensesOf(inputs) {
  // The last `node_modules` of a path counts, because a package can bring another one inside itself.
  const folders = [...new Set(inputs.flatMap((file) => file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1] ?? []))].sort();
  return folders.map((folder) => {
    const name = folder.split('node_modules/').at(-1);
    const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license'].map((one) => `${folder}/${one}`).find(existsSync);
    if (file === undefined) throw new Error(`${name} has no license file, so it cannot be put into the page`);
    return `${name}\n\n${readFileSync(file, 'utf8').trim()}`;
  });
}

for (const [name, start] of Object.entries(programs)) {
  const options = optionsFor(name, start);
  const { metafile } = await build({ ...options, write: false, metafile: true });
  const licenses = licensesOf(Object.keys(metafile.inputs));
  const banner = `/*! This program contains the following packages.\n\n${licenses.join('\n\n').replaceAll('*/', '* /').replaceAll('\r\n', '\n')}\n*/`;
  await build({ ...options, banner: { js: banner } });
}
