/** Puts the page of the dashboard, with React and vizfootprint, into two files. So the people who use it install neither. */
import { build } from 'esbuild';

await build({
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
});
