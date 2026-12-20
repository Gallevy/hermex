import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchPackageInfo, trimPackument } from '../../src/npm-registry/client';

const fullPackument = {
  _id: 'left-pad',
  _rev: '42-abc',
  name: 'left-pad',
  description: 'String left pad',
  readme: '# left-pad\n'.repeat(1000),
  maintainers: [{ name: 'someone' }],
  'dist-tags': { latest: '1.3.0', next: '2.0.0-rc.1' },
  time: {
    created: '2014-03-01T00:00:00.000Z',
    modified: '2020-01-01T00:00:00.000Z',
    '1.0.0': '2014-03-01T00:00:00.000Z',
    '1.3.0': '2018-04-09T00:00:00.000Z',
  },
  versions: {
    '1.0.0': {
      name: 'left-pad',
      version: '1.0.0',
      dist: { tarball: 'https://example/left-pad-1.0.0.tgz' },
      deprecated: 'use String.prototype.padStart()',
    },
    '1.3.0': {
      name: 'left-pad',
      version: '1.3.0',
      dist: { tarball: 'https://example/left-pad-1.3.0.tgz' },
    },
  },
};

describe('trimPackument', () => {
  it('keeps only the fields the enricher reads', () => {
    expect(trimPackument(fullPackument)).toEqual({
      name: 'left-pad',
      'dist-tags': fullPackument['dist-tags'],
      time: fullPackument.time,
      versions: {
        '1.0.0': { deprecated: 'use String.prototype.padStart()' },
      },
    });
  });

  it('keeps a package-level deprecation notice', () => {
    expect(
      trimPackument({ ...fullPackument, deprecated: 'gone' })?.deprecated,
    ).toBe('gone');
  });

  it('tolerates a document without versions or dist-tags', () => {
    expect(trimPackument({ name: 'x', time: {} })).toEqual({
      name: 'x',
      time: {},
      versions: {},
    });
  });

  it('returns null for a non-object body', () => {
    expect(trimPackument(null)).toBeNull();
    expect(trimPackument('nope')).toBeNull();
  });
});

describe('fetchPackageInfo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the trimmed packument, never the full one', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify(fullPackument), { status: 200 }),
        ),
    );

    const info = await fetchPackageInfo('left-pad', 'https://registry.example');

    expect(info).toEqual(trimPackument(fullPackument));
    expect(info).not.toHaveProperty('readme');
  });
});
