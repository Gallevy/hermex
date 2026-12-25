import fs from 'node:fs';
import module from 'node:module';
import path from 'node:path';
import url from 'node:url';
import license from 'rollup-plugin-license';
import { defineConfig, type Rolldown } from 'tsdown';

// `typescript` here is the native tsgo binary preview (see package.json), which has no
// classic JS compiler API for rolldown-plugin-dts to `require`. Resolve its platform-specific
// native executable directly so `.d.ts` generation for the library entry can spawn it.
// Since TypeScript 7.1, `getExePath` takes the Node modules it uses as an argument.
const tscPkgJsonUrl = import.meta.resolve('typescript/package.json');
const { default: getExePath } = await import(
  new URL('./lib/getExePath.js', tscPkgJsonUrl).href
);
const tsgoPath = getExePath({ fs, module, path, url });

// Two packages stay dependencies: oxc-parser loads a native binary per
// platform, and @yarnpkg/lockfile publishes no license text to ship along.
// Everything else is bundled, so `npx hermex` downloads 5 packages instead of
// 54 and Node loads a few files instead of hundreds.
const deps = { onlyBundle: false } as const;

// glob, minimatch and path-scurry resolve to a minified file that already
// contains their own dependencies, which hides those from the license report.
// Their unminified entry sits next to it and imports them normally.
const unminifiedEntries = {
  name: 'unminified-entries',
  async resolveId(source: string, importer: string | undefined) {
    if (!/^(glob|minimatch|path-scurry)$/.test(source)) return null;
    const resolved = await this.resolve(source, importer, { skipSelf: true });
    return resolved && resolved.id.replace(/index\.min\.js$/, 'index.js');
  },
} satisfies Rolldown.Plugin;

export default defineConfig([
  {
    entry: ['src/cli.ts'],
    deps,
    format: 'esm',
    platform: 'node',
    target: 'node24',
    outDir: 'dist',
    clean: true,
    sourcemap: false,
    dts: false,
    // The bundled packages' licenses require their notices to ship along.
    plugins: [
      unminifiedEntries,
      license({
        thirdParty: { output: path.resolve('dist/THIRD_PARTY_LICENSES.txt') },
      }),
    ],
    splitting: false,
  },
  {
    entry: ['src/index.ts'],
    deps: {
      ...deps,
      // zod's locale types can't be bundled, and none end up in ours.
      dts: { neverBundle: [/locales/] },
    },
    treeshake: { moduleSideEffects: 'no-external' },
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
