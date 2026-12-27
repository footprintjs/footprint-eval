/** Puts the page of the dashboard, with React and vizfootprint, into two files. So the people who use it install neither. */
import { existsSync, readFileSync } from 'node:fs';

import { build } from 'esbuild';

const options = {
  entryPoints: { app: 'src/dashboard/app/main.tsx' },
  outdir: 'dist/dashboard',
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'inline',
  logLevel: 'warning',
};

/** The license of every package that ends up in the page. It asks to be passed on with the code. */
const { metafile } = await build({ ...options, write: false, metafile: true });
const packages = [...new Set(Object.keys(metafile.inputs).flatMap((file) => file.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1] ?? []))].sort();
const licenses = packages.map((name) => {
  const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license'].map((one) => `node_modules/${name}/${one}`).find(existsSync);
  if (file === undefined) throw new Error(`${name} has no license file, so it cannot be put into the page`);
  return `${name}\n\n${readFileSync(file, 'utf8').trim()}`;
});
const banner = `/*! This program contains the following packages.\n\n${licenses.join('\n\n').replaceAll('*/', '* /').replaceAll('\r\n', '\n')}\n*/`;
await build({ ...options, banner: { js: banner } });
