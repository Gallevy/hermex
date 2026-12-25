import fs from 'node:fs';
import module from 'node:module';
import path from 'node:path';
import url from 'node:url';
import { defineConfig } from 'tsdown';

// `typescript` here is the native tsgo binary preview (see package.json), which has no
// classic JS compiler API for rolldown-plugin-dts to `require`. Resolve its platform-specific
// native executable directly so `.d.ts` generation for the library entry can spawn it.
// Since TypeScript 7.1, `getExePath` takes the Node modules it uses as an argument.
const tscPkgJsonUrl = import.meta.resolve('typescript/package.json');
const { default: getExePath } = await import(
  new URL('./lib/getExePath.js', tscPkgJsonUrl).href
);
const tsgoPath = getExePath({ fs, module, path, url });

export default defineConfig([
  {
    entry: ['src/cli.ts'],
    format: 'esm',
    platform: 'node',
    target: 'node24',
    outDir: 'dist',
    clean: true,
    sourcemap: false,
    dts: false,
    splitting: false,
  },
  {
    entry: ['src/index.ts'],
    format: 'esm',
    platform: 'node',
    target: 'node24',
    outDir: 'dist',
    clean: false,
    sourcemap: false,
    dts: { tsgo: { path: tsgoPath } },
    splitting: false,
  },
]);
