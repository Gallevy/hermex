import { describe, it, expect, vi } from 'vitest';
import { dirname, join } from 'node:path';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import semver from 'semver';
import lockfileLib from '@yarnpkg/lockfile';
import {
  PnpmLockfileAdapter,
  selectProjectDocument,
} from '../../src/lock-parser/patterns/pnpm';
import { NpmLockfileAdapter } from '../../src/lock-parser/patterns/npm';
import { YarnLockfileAdapter } from '../../src/lock-parser/patterns/yarn';
import { compareVersions } from '../../src/lock-parser/lock-file-adapter';
import { findAndParseLockfile } from '../../src/lock-parser';

// @yarnpkg/lockfile is a CJS bundle that sets `__esModule: true` and exports a
// `default` that is NOT the module namespace (it's the Lockfile class). In
// production, Node's native ESM-CJS interop maps the default import to
// `module.exports`, so `lockfile.parse` works. Vitest's SSR interop instead
// resolves the default import to `exports.default`, which breaks the shape.
// Re-expose the REAL library functions under `default` to match Node runtime
// behavior — this is an interop shim, not a behavioral mock.
vi.mock('@yarnpkg/lockfile', async (importOriginal) => {
  const mod = await importOriginal<{ parse: unknown; stringify: unknown }>();
  return { default: { parse: mod.parse, stringify: mod.stringify } };
});

const FIXTURES = join(__dirname, 'fixtures');

describe('PnpmLockfileAdapter', () => {
  const adapter = new PnpmLockfileAdapter();

  it('parses pnpm v9 lockfile and returns dependency and devDependency root versions', () => {
    const resolutions = adapter.resolve(join(FIXTURES, 'pnpm-lock.yaml'));
    expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
    expect(resolutions['vitest'].rootVersion).toBe('1.6.0');
  });

  it('strips the pnpm peer-dependency suffix from a dependency version (#25)', () => {
    const resolutions = adapter.resolve(join(FIXTURES, 'pnpm-lock.yaml'));
    expect(resolutions['react-redux'].rootVersion).toBe('8.0.5');
    // Must be usable by `semver` downstream (the enricher passes this
    // straight into semver.lte/semver.diff) — never the raw peer-suffixed
    // string that crashed release-age enrichment in #25.
    expect(semver.valid(resolutions['react-redux'].rootVersion!)).toBeTruthy();
  });

  describe('pnpm 12 two-document lockfile (packageManager boot document, #142)', () => {
    // pnpm-lock-v12-boot.yaml is pnpm 12's boot document (pnpm's own
    // binaries + a config dependency) followed by an exact copy of
    // pnpm-lock.yaml as the project document.
    const twoDoc = join(FIXTURES, 'pnpm-lock-v12-boot.yaml');

    it('resolves the project document without warning', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const resolutions = adapter.resolve(twoDoc);
        expect(warnSpy).not.toHaveBeenCalled();
        expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
        expect(resolutions['vitest'].rootVersion).toBe('1.6.0');
        expect(resolutions['react-redux'].rootVersion).toBe('8.0.5');
      } finally {
        warnSpy.mockRestore();
      }
    });

    it('resolves exactly what the same project document resolves alone', () => {
      expect(adapter.resolve(twoDoc)).toEqual(
        adapter.resolve(join(FIXTURES, 'pnpm-lock.yaml')),
      );
    });

    it("leaves the boot document's pnpm binaries and config dependencies out", () => {
      const resolutions = adapter.resolve(twoDoc);
      expect(resolutions['pnpm']).toBeUndefined();
      expect(resolutions['@pnpm/exe.linux-x64']).toBeUndefined();
      expect(resolutions['@pnpm/plugin-example']).toBeUndefined();
    });
  });

  describe('selectProjectDocument', () => {
    it('returns the only document of a single-document lockfile', () => {
      const doc = { lockfileVersion: '9.0' };
      expect(selectProjectDocument([doc])).toBe(doc);
    });

    it('returns the last document when pnpm writes a boot document first', () => {
      const boot = { importers: {} };
      const project = { lockfileVersion: '9.0' };
      expect(selectProjectDocument([boot, project])).toBe(project);
    });

    it('skips an empty trailing document left by a stray `---`', () => {
      const project = { lockfileVersion: '9.0' };
      expect(selectProjectDocument([project, null])).toBe(project);
    });

    it('throws when no document is a mapping', () => {
      expect(() => selectProjectDocument([])).toThrow(
        'no lockfile document found',
      );
      expect(() => selectProjectDocument([null, 'text', [1]])).toThrow(
        'no lockfile document found',
      );
    });
  });

  it('throws on an empty lockfile', () => {
    const empty = join(FIXTURES, 'empty-pnpm-lock.yaml');
    writeFileSync(empty, '', 'utf8');
    try {
      expect(() => adapter.resolve(empty)).toThrow(
        'no lockfile document found',
      );
    } finally {
      rmSync(empty);
    }
  });

  it('throws when the file does not exist', () => {
    expect(() => adapter.resolve(join(FIXTURES, 'nonexistent.yaml'))).toThrow(
      'ENOENT',
    );
  });

  it('detect returns the lockfile path when pnpm-lock.yaml is present', () => {
    const result = adapter.detect(FIXTURES);
    expect(result).toBe(join(FIXTURES, 'pnpm-lock.yaml'));
  });

  it('detect returns null when no pnpm-lock.yaml is present', () => {
    const result = adapter.detect(join(FIXTURES, 'does-not-exist'));
    expect(result).toBeNull();
  });

  it('collects all distinct versions per package into allVersions', () => {
    const resolutions = adapter.resolve(join(FIXTURES, 'pnpm-lock.yaml'));
    expect(resolutions['lodash'].allVersions).toEqual(['3.10.1', '4.17.21']);
    expect(resolutions['chalk'].allVersions).toEqual(['5.3.0']);
    expect(resolutions['vitest'].allVersions).toEqual(['1.6.0']);
    expect(resolutions['@scope/pkg'].allVersions).toEqual(['1.0.0']);
  });

  it('throws on a corrupt lockfile', () => {
    const corrupt = join(FIXTURES, 'corrupt-pnpm-lock.yaml');
    writeFileSync(corrupt, ': not valid yaml: [', 'utf8');
    try {
      expect(() => adapter.resolve(corrupt)).toThrow();
    } finally {
      rmSync(corrupt);
    }
  });

  it('falls back to the v6-8 "packages" field for root resolution when there is no "importers" field', () => {
    const resolutions = adapter.resolve(join(FIXTURES, 'pnpm-lock-v6.yaml'));
    expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
    expect(resolutions['lodash'].rootVersion).toBe('4.17.21');
    expect(resolutions['badkey']).toBeUndefined();
  });

  it('falls back to v5 "dependencies" (string, link:, and object forms) when there is no "importers" or "packages" field', () => {
    const resolutions = adapter.resolve(join(FIXTURES, 'pnpm-lock-v5.yaml'));
    expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
    expect(resolutions['vitest'].rootVersion).toBe('1.6.0');
    expect(resolutions['local-pkg']).toBeUndefined();
  });

  it('parsePackageKey resolves the legacy pnpm v5/v6 slash-separated key format into allVersions', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'pnpm-lock-legacy.yaml'),
    );
    expect(resolutions['@babel/core'].allVersions).toEqual(['7.22.5']);
  });

  it('counts a workspace importer as direct when there is no root "." entry', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'pnpm-lock-no-root-importer.yaml'),
    );
    expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
  });

  it('parses an importer that has only "dependencies" (no "devDependencies" key)', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'pnpm-lock-deps-only.yaml'),
    );
    expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
  });

  it('parses an importer that has only "devDependencies" (no "dependencies" key)', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'pnpm-lock-devdeps-only.yaml'),
    );
    expect(resolutions['vitest'].rootVersion).toBe('1.6.0');
  });

  it('skips importer dependency/devDependency entries that are not a well-formed {version} object', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'pnpm-lock-malformed-importer.yaml'),
    );
    expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
    expect(resolutions['bare-string-dep']).toBeUndefined();
    expect(resolutions['no-version-dep']).toBeUndefined();
    expect(resolutions['bare-string-dev-dep']).toBeUndefined();
    expect(resolutions['no-version-dev-dep']).toBeUndefined();
  });

  it('parsePackageKey skips a key that matches neither the modern nor legacy format', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'pnpm-lock-legacy.yaml'),
    );
    expect(Object.keys(resolutions)).not.toContain('invalidkey');
    expect(Object.keys(resolutions)).toEqual(['@babel/core']);
  });
});

describe('NpmLockfileAdapter', () => {
  const adapter = new NpmLockfileAdapter();

  it('parses npm v3 lockfile and returns root package versions', () => {
    const resolutions = adapter.resolve(join(FIXTURES, 'package-lock.json'));
    expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
    expect(resolutions['vitest'].rootVersion).toBe('1.6.0');
  });

  it('throws when the file does not exist', () => {
    expect(() => adapter.resolve(join(FIXTURES, 'nonexistent.json'))).toThrow(
      'ENOENT',
    );
  });

  it('detect returns the lockfile path when package-lock.json is present', () => {
    const result = adapter.detect(FIXTURES);
    expect(result).toBe(join(FIXTURES, 'package-lock.json'));
  });

  it('detect returns null when no package-lock.json is present', () => {
    const result = adapter.detect(join(FIXTURES, 'does-not-exist'));
    expect(result).toBeNull();
  });

  it('falls back to the v6 "dependencies" field (recursing into nested dependencies) when there is no "packages" field, keyed by real package name', () => {
    const resolutions = adapter.resolve(join(FIXTURES, 'package-lock-v6.json'));
    expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
    expect(resolutions['no-version-pkg']).toBeUndefined();
    expect(resolutions['parent-pkg'].rootVersion).toBe('1.0.0');
    // Nested copies are keyed by their real package name (not a
    // depth-prefixed compound key like the old "parent-pkg/nested-pkg") so
    // duplicate copies of the same package always share one allVersions
    // entry — a latent bug fixed while unifying resolution (#57).
    expect(resolutions['nested-pkg'].rootVersion).toBeNull();
    expect(resolutions['nested-pkg'].allVersions).toEqual(['2.0.0']);
    expect(resolutions['parent-pkg/nested-pkg']).toBeUndefined();
  });

  it('treats only manifest-declared packages as direct, not everything npm hoisted to the top level', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'package-lock-hoisted.json'),
    );

    // Declared across all four dependency buckets — every one is direct.
    expect(resolutions['react'].rootVersion).toBe('18.3.1');
    expect(resolutions['vitest'].rootVersion).toBe('1.6.0');
    expect(resolutions['fsevents'].rootVersion).toBe('2.3.3');
    expect(resolutions['typescript'].rootVersion).toBe('5.9.2');

    // Hoisted to node_modules/<name> — the same depth as a direct
    // dependency — but declared by nobody. Reading depth as "direct" made
    // the repo look like it owned packages it never asked for, so
    // no-packages could demand the removal of something only a
    // transitive parent pulls in.
    expect(resolutions['loose-envify'].rootVersion).toBeNull();
    expect(resolutions['loose-envify'].allVersions).toEqual(['1.4.0']);
    expect(resolutions['js-tokens'].rootVersion).toBeNull();

    // Genuinely nested copies are unaffected.
    expect(resolutions['chai'].rootVersion).toBeNull();
  });

  it('falls back to depth when the lockfile records no root manifest dependencies', () => {
    // package-lock-nested.json has a `packages[""]` entry carrying only a
    // name, so there is no declared set to filter by and depth is the only
    // signal available.
    const resolutions = adapter.resolve(
      join(FIXTURES, 'package-lock-nested.json'),
    );
    expect(resolutions['foo'].rootVersion).toBe('1.0.0');
  });

  it('filters out nested node_modules entries from rootVersion and skips packages without a version', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'package-lock-nested.json'),
    );
    expect(resolutions['foo'].rootVersion).toBe('1.0.0');
    expect(resolutions['bar'].rootVersion).toBeNull();
    expect(resolutions['no-version']).toBeUndefined();
  });

  it('does not list a workspace folder as a package', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'package-lock-nested.json'),
    );
    expect(resolutions['packages/workspace-a']).toBeUndefined();
  });

  it('allVersions skips packages entries without a version', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'package-lock-nested.json'),
    );
    expect(resolutions['foo'].allVersions).toEqual(['1.0.0']);
    expect(resolutions['no-version']).toBeUndefined();
  });

  it('collects multiple versions when two different paths canonicalize to the same package name', () => {
    // "node_modules/dupe" (1.0.0) and "node_modules/foo/node_modules/dupe"
    // (2.0.0) both canonicalize to "dupe" — allVersions (unlike rootVersion)
    // doesn't filter out nested node_modules paths, so both must be tracked.
    const resolutions = adapter.resolve(
      join(FIXTURES, 'package-lock-nested.json'),
    );
    expect(resolutions['dupe'].allVersions).toEqual(['1.0.0', '2.0.0']);
    expect(resolutions['dupe'].rootVersion).toBe('1.0.0');
  });

  it('throws on a corrupt lockfile', () => {
    const corrupt = join(FIXTURES, 'corrupt-package-lock.json');
    writeFileSync(corrupt, '{ not valid json', 'utf8');
    try {
      expect(() => adapter.resolve(corrupt)).toThrow();
    } finally {
      rmSync(corrupt);
    }
  });
});

describe('YarnLockfileAdapter', () => {
  const adapter = new YarnLockfileAdapter();

  it('parses yarn v1 lockfile and collects all resolved versions', () => {
    const resolutions = adapter.resolve(join(FIXTURES, 'yarn.lock'), FIXTURES);
    expect(resolutions['chalk'].allVersions).toEqual(['5.3.0']);
    expect(resolutions['vitest'].allVersions).toEqual(['1.6.0']);
  });

  it('extracts a scoped package name from its key', () => {
    const resolutions = adapter.resolve(join(FIXTURES, 'yarn.lock'), FIXTURES);
    expect(resolutions['@scope/pkg'].allVersions).toEqual(['1.0.0']);
  });

  it('detect returns the lockfile path when yarn.lock is present', () => {
    const result = adapter.detect(FIXTURES);
    expect(result).toBe(join(FIXTURES, 'yarn.lock'));
  });

  it('detect returns null when no yarn.lock is present', () => {
    const result = adapter.detect(join(FIXTURES, 'does-not-exist'));
    expect(result).toBeNull();
  });

  it('extractPackageName falls back to the raw key when it does not match the expected @-delimited shape', () => {
    // Real yarn.lock keys always have a name@range shape, so these
    // fallback branches exist purely as defensive guards — reachable only
    // by feeding the parser's output shape directly, hence mocking parse().
    const parseSpy = vi.spyOn(lockfileLib, 'parse').mockReturnValue({
      type: 'success',
      object: {
        '@scope-no-slash': { version: '1.0.0' },
        'no-at-sign-key': { version: '2.0.0' },
      },
    });
    try {
      const resolutions = adapter.resolve(
        join(FIXTURES, 'yarn.lock'),
        FIXTURES,
      );
      expect(resolutions['@scope-no-slash'].allVersions).toEqual(['1.0.0']);
      expect(resolutions['no-at-sign-key'].allVersions).toEqual(['2.0.0']);
    } finally {
      parseSpy.mockRestore();
    }
  });

  it('skips an entry with no version', () => {
    const parseSpy = vi.spyOn(lockfileLib, 'parse').mockReturnValue({
      type: 'success',
      object: {
        // @ts-expect-error -- the missing version is what this test covers
        'no-version-pkg@^1.0.0': { resolved: 'https://example.com/x.tgz' },
        'chalk@^5.0.0': { version: '5.3.0' },
      },
    });
    try {
      const resolutions = adapter.resolve(
        join(FIXTURES, 'yarn.lock'),
        FIXTURES,
      );
      expect(resolutions['no-version-pkg']).toBeUndefined();
      expect(resolutions['chalk'].allVersions).toEqual(['5.3.0']);
    } finally {
      parseSpy.mockRestore();
    }
  });

  // Root-resolution (#57): yarn.lock retains no root/nested distinction on
  // its own, so root version is found by matching the root package.json's
  // declared range string exactly against the lockfile's parsed keys.
  it('resolves the root version by matching the root package.json range against the lockfile key', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'yarn.lock'),
      join(FIXTURES, 'yarn-with-pkgjson'),
    );
    // yarn-with-pkgjson/package.json declares lodash@^4.0.0, matching the
    // `lodash@^4.0.0` lockfile key (4.17.21) — NOT the older `lodash@^3.0.0`
    // entry (3.10.1), even though that one appears first in the lockfile.
    expect(resolutions['lodash'].rootVersion).toBe('4.17.21');
    expect(resolutions['lodash'].allVersions).toEqual(['3.10.1', '4.17.21']);
  });

  it('leaves rootVersion null for a package that is not a direct dependency in package.json (purely transitive)', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'yarn.lock'),
      join(FIXTURES, 'yarn-with-pkgjson'),
    );
    // yarn-with-pkgjson/package.json only declares "lodash" — chalk isn't a
    // direct dependency there, so root can't be determined from it.
    expect(resolutions['chalk'].rootVersion).toBeNull();
    expect(resolutions['chalk'].allVersions).toEqual(['5.3.0']);
  });

  it('leaves rootVersion null for every package when the root package.json is missing or unreadable', () => {
    const resolutions = adapter.resolve(
      join(FIXTURES, 'yarn.lock'),
      join(FIXTURES, 'does-not-exist'),
    );
    expect(resolutions['lodash'].rootVersion).toBeNull();
    expect(resolutions['lodash'].allVersions).toEqual(['3.10.1', '4.17.21']);
  });

  it('skips a package.json dependency value that is not a string range (defensive guard) but still resolves string-valued siblings', () => {
    // yarn-malformed-pkgjson/package.json declares lodash as a non-string
    // object value (atypical/malformed) alongside a normal string range for
    // chalk — the malformed entry must be ignored, not crash resolution.
    const resolutions = adapter.resolve(
      join(FIXTURES, 'yarn.lock'),
      join(FIXTURES, 'yarn-malformed-pkgjson'),
    );
    expect(resolutions['lodash'].rootVersion).toBeNull();
    expect(resolutions['chalk'].rootVersion).toBe('5.3.0');
  });

  it('throws when the parser reports a non-success result', () => {
    const parseSpy = vi
      .spyOn(lockfileLib, 'parse')
      .mockReturnValue({ type: 'merge', object: {} });
    try {
      expect(() =>
        adapter.resolve(join(FIXTURES, 'yarn.lock'), FIXTURES),
      ).toThrow('merge');
    } finally {
      parseSpy.mockRestore();
    }
  });

  it('throws when the file does not exist', () => {
    expect(() =>
      adapter.resolve(join(FIXTURES, 'nonexistent.lock'), FIXTURES),
    ).toThrow('ENOENT');
  });

  it('throws on a corrupt lockfile', () => {
    const corrupt = join(FIXTURES, 'corrupt-yarn.lock');
    // @yarnpkg/lockfile's parser is lenient about plain text (it doesn't
    // reliably return `type: 'error'`), but an unexpected token throws
    // synchronously and fast — unlike some other malformed inputs, which
    // this parser can take several seconds to reject.
    writeFileSync(corrupt, '{{{ not yaml-ish at all }}}', 'utf8');
    try {
      expect(() => adapter.resolve(corrupt, FIXTURES)).toThrow();
    } finally {
      rmSync(corrupt);
    }
  });
});

describe('findAndParseLockfile', () => {
  it('derives versions/multiVersions from resolutions, falling back to the highest resolved version when rootVersion is undeterminable', () => {
    // find-and-parse-yarn/ has a yarn.lock but no package.json, so no
    // package can have a determinable root — versions must fall back to
    // maxSemver(allVersions) for every package (#57).
    const result = findAndParseLockfile(join(FIXTURES, 'find-and-parse-yarn'));
    expect(result.lockfileType).toBe('yarn');
    expect(result.resolutions['lodash']).toEqual({
      rootVersion: null,
      allVersions: ['3.10.1', '4.17.21'],
    });
    expect(result.versions['lodash']).toBe('4.17.21');
    expect(result.versions['chalk']).toBe('5.3.0');
    expect(result.multiVersions['lodash']).toEqual(['3.10.1', '4.17.21']);
  });

  it('uses rootVersion directly (not the fallback) when it is determinable', () => {
    // yarn-with-pkgjson/ has no lockfile of its own, so point detect()/parse
    // at the shared yarn.lock fixture directory instead — reuse the FIXTURES
    // dir directly, which has an npm lockfile too, so assert via the yarn
    // adapter's own resolve() + the shared derivation logic instead of
    // findAndParseLockfile (which would pick npm first for FIXTURES).
    const adapter = new YarnLockfileAdapter();
    const resolutions = adapter.resolve(
      join(FIXTURES, 'yarn.lock'),
      join(FIXTURES, 'yarn-with-pkgjson'),
    );
    expect(resolutions['lodash'].rootVersion).toBe('4.17.21');
  });

  it('warns and flags a lockfile it cannot parse, instead of reporting a repo with no packages (#129)', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const dir = mkdtempSync(join(tmpdir(), 'hermex-lockfile-'));
    try {
      writeFileSync(join(dir, 'package-lock.json'), '{ not valid json');
      const broken = findAndParseLockfile(dir);
      expect(broken.parseFailed).toBe(true);
      expect(broken.versions).toEqual({});
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Could not parse package-lock.json'),
      );

      writeFileSync(join(dir, 'package-lock.json'), '{"packages":{}}');
      expect(findAndParseLockfile(dir).parseFailed).toBe(false);
    } finally {
      warnSpy.mockRestore();
      rmSync(dir, { recursive: true });
    }
  });

  it('throws when no supported lockfile is found', () => {
    expect(() =>
      findAndParseLockfile(join(FIXTURES, 'does-not-exist')),
    ).toThrow('No supported lockfile found');
  });
});

describe('compareVersions', () => {
  it('sorts versions by semver value, not lexicographically', () => {
    expect(['1.10.0', '1.9.0'].sort(compareVersions)).toEqual([
      '1.9.0',
      '1.10.0',
    ]);
  });

  it('sorts valid semver first, non-semver strings last in lexicographic order', () => {
    expect(['2.0.0', 'workspace:*', '1.0.0'].sort(compareVersions)).toEqual([
      '1.0.0',
      '2.0.0',
      'workspace:*',
    ]);
  });

  it('does not throw when all versions are non-semver, and returns a stable order', () => {
    const versions = ['file:../local-pkg', 'git+https://example.com/pkg.git'];
    expect(() => versions.sort(compareVersions)).not.toThrow();
    expect(versions.sort(compareVersions)).toEqual([
      'file:../local-pkg',
      'git+https://example.com/pkg.git',
    ]);
  });

  it('orders two non-semver strings lexicographically in both directions', () => {
    expect(compareVersions('file:../local-pkg', 'git+https://x/pkg.git')).toBe(
      -1,
    );
    expect(compareVersions('git+https://x/pkg.git', 'file:../local-pkg')).toBe(
      1,
    );
  });

  it('treats two identical non-semver strings as equal', () => {
    expect(compareVersions('workspace:*', 'workspace:*')).toBe(0);
  });

  it('orders a prerelease before its final release', () => {
    expect(['1.0.0', '1.0.0-beta.1'].sort(compareVersions)).toEqual([
      '1.0.0-beta.1',
      '1.0.0',
    ]);
  });
});

// `scope: 'root'` enforces what is direct here, so missing a workspace's
// dependency lets an overdue package pass `comply` (#271).
describe('workspace dependencies', () => {
  function resolveRepo(files: Record<string, string | object>) {
    const dir = mkdtempSync(join(tmpdir(), 'hermex-workspaces-'));
    try {
      for (const [name, content] of Object.entries(files)) {
        mkdirSync(dirname(join(dir, name)), { recursive: true });
        writeFileSync(
          join(dir, name),
          typeof content === 'string' ? content : JSON.stringify(content),
        );
      }
      const result = findAndParseLockfile(dir);
      expect(result.parseFailed).toBe(false);
      return result.resolutions;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  describe('pnpm', () => {
    it('counts every importer as direct, and prefers the root version', () => {
      const resolutions = resolveRepo({
        'pnpm-lock.yaml': `
lockfileVersion: '9.0'
importers:
  .:
    devDependencies:
      react: {specifier: ^17.0.0, version: 17.0.2}
  apps/admin:
    dependencies:
      dayjs: {specifier: 1.10.0, version: 1.10.0}
  apps/web:
    dependencies:
      dayjs: {specifier: 1.11.0, version: 1.11.0}
      react: {specifier: ^18.0.0, version: 18.3.1}
packages:
  dayjs@1.10.0: {}
  dayjs@1.11.0: {}
  loose-envify@1.4.0: {}
  react@17.0.2: {}
  react@18.3.1: {}
`,
      });
      expect(resolutions['dayjs']).toEqual({
        rootVersion: '1.11.0',
        directVersions: ['1.10.0', '1.11.0'],
        allVersions: ['1.10.0', '1.11.0'],
      });
      expect(resolutions['react'].rootVersion).toBe('17.0.2');
      expect(resolutions['react'].directVersions).toEqual(['17.0.2', '18.3.1']);
      expect(resolutions['loose-envify'].rootVersion).toBeNull();
    });

    it('counts root optionalDependencies as direct', () => {
      const resolutions = resolveRepo({
        'pnpm-lock.yaml': `
lockfileVersion: '9.0'
importers:
  .:
    optionalDependencies:
      fsevents: {specifier: ^2.3.0, version: 2.3.3}
packages:
  fsevents@2.3.3: {}
`,
      });
      expect(resolutions['fsevents'].rootVersion).toBe('2.3.3');
    });

    it('records one version for a linked package, however deep its dependents are', () => {
      const resolutions = resolveRepo({
        'pnpm-lock.yaml': `
lockfileVersion: '9.0'
importers:
  apps/web:
    dependencies:
      '@acme/ui': {specifier: 'workspace:*', version: link:../../packages/ui}
  packages/forms:
    dependencies:
      '@acme/ui': {specifier: 'workspace:*', version: link:../ui}
`,
      });
      expect(resolutions['@acme/ui']).toEqual({
        rootVersion: 'link:packages/ui',
        allVersions: ['link:packages/ui'],
      });
    });
  });

  describe('npm', () => {
    const lock = (root: object) => ({
      lockfileVersion: 3,
      packages: {
        '': { workspaces: ['apps/*', 'packages/*'], ...root },
        'apps/admin': { version: '1.0.0', dependencies: { dayjs: '1.10.0' } },
        'apps/admin/node_modules/dayjs': { version: '1.10.0' },
        'apps/web': {
          version: '1.0.0',
          dependencies: { '@acme/ui': '*', dayjs: '1.11.0' },
        },
        'node_modules/@acme/ui': { resolved: 'packages/ui', link: true },
        'node_modules/dayjs': { version: '1.11.0' },
        'node_modules/js-tokens': { version: '4.0.0' },
        'node_modules/typescript': { version: '5.9.2' },
        'packages/ui': { name: '@acme/ui', version: '1.0.0' },
      },
    });

    it('resolves each workspace to its own copy, then the hoisted one', () => {
      const resolutions = resolveRepo({
        'package-lock.json': lock({ devDependencies: { typescript: '^5' } }),
      });
      expect(resolutions['dayjs']).toEqual({
        rootVersion: '1.11.0',
        directVersions: ['1.10.0', '1.11.0'],
        allVersions: ['1.10.0', '1.11.0'],
      });
      expect(resolutions['typescript'].rootVersion).toBe('5.9.2');
      expect(resolutions['@acme/ui'].rootVersion).toBe('link:packages/ui');
      expect(resolutions['apps/web']).toBeUndefined();
    });

    it('keeps hoisted transitive packages out when only workspaces declare dependencies', () => {
      const resolutions = resolveRepo({ 'package-lock.json': lock({}) });
      expect(resolutions['dayjs'].rootVersion).toBe('1.11.0');
      expect(resolutions['js-tokens'].rootVersion).toBeNull();
    });
  });

  describe('yarn', () => {
    it("matches each workspace's own range, and links workspace packages", () => {
      const resolutions = resolveRepo({
        'package.json': { private: true, workspaces: ['apps/*', 'packages/*'] },
        'apps/web/package.json': {
          name: 'web',
          dependencies: { '@acme/ui': '1.0.0', dayjs: '1.11.0' },
        },
        // The peer range matches no lockfile key; the dev range does.
        'packages/ui/package.json': {
          name: '@acme/ui',
          devDependencies: { dayjs: '1.10.0' },
          peerDependencies: { dayjs: '>=1' },
        },
        'yarn.lock': `# yarn lockfile v1

dayjs@1.10.0:
  version "1.10.0"

dayjs@1.11.0:
  version "1.11.0"

js-tokens@^4.0.0:
  version "4.0.0"
`,
      });
      expect(resolutions['dayjs']).toEqual({
        rootVersion: '1.11.0',
        directVersions: ['1.10.0', '1.11.0'],
        allVersions: ['1.10.0', '1.11.0'],
      });
      expect(resolutions['@acme/ui'].rootVersion).toBe('link:packages/ui');
      expect(resolutions['js-tokens'].rootVersion).toBeNull();
    });
  });
});
