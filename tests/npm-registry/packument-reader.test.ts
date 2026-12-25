import { describe, expect, it } from 'vitest';
import { readPackument } from '../../src/npm-registry/packument-reader';

const read = (json: string) => readPackument(new TextEncoder().encode(json));

const packument = {
  _id: 'left-pad',
  _rev: '42-abc',
  name: 'left-pad',
  description: 'String left pad',
  'dist-tags': { latest: '1.3.0', next: '2.0.0-rc.1' },
  versions: {
    '1.0.0': {
      name: 'left-pad',
      version: '1.0.0',
      dist: { tarball: 'https://example/left-pad-1.0.0.tgz' },
      deprecated: 'use String.prototype.padStart()',
      scripts: { test: 'node test' },
    },
    '1.3.0': { name: 'left-pad', version: '1.3.0', keywords: ['pad', '}'] },
  },
  time: {
    created: '2014-03-01T00:00:00.000Z',
    '1.0.0': '2014-03-01T00:00:00.000Z',
    '1.3.0': '2018-04-09T00:00:00.000Z',
  },
  maintainers: [{ name: 'someone' }],
  readme: '# left-pad\n',
};

const expected = {
  name: 'left-pad',
  'dist-tags': packument['dist-tags'],
  time: packument.time,
  versions: { '1.0.0': { deprecated: 'use String.prototype.padStart()' } },
};

describe('readPackument', () => {
  it.each([
    ['minified', JSON.stringify(packument)],
    ['indented', JSON.stringify(packument, null, 2)],
  ])('keeps only the fields the enricher reads (%s)', (_, json) => {
    expect(read(json)).toEqual(expected);
  });

  it('is not fooled by skipped values that look like structure', () => {
    const tricky = {
      ...packument,
      readme: '"time":{"9.9.9":"x"} \\" } ] , { [ \\\\',
      config: { name: 'nested', time: { '9.9.9': 'x' }, deprecated: 'nested' },
      versions: {
        ...packument.versions,
        '1.3.0': { config: { deprecated: 'nested' }, main: 'a\\', x: [[], {}] },
      },
    };
    expect(read(JSON.stringify(tricky))).toEqual(expected);
  });

  it('decodes escapes and multi-byte characters', () => {
    const json = `{"name":"caf\\u00e9","time":{},"versions":{"1.0.0":{"deprecated":"søg \\"nyt\\" 🚀"}}}`;
    expect(read(json)).toEqual({
      name: 'café',
      time: {},
      versions: { '1.0.0': { deprecated: 'søg "nyt" 🚀' } },
    });
  });

  it('keeps a package-level deprecation notice', () => {
    expect(read('{"name":"x","deprecated":"gone"}')?.deprecated).toBe('gone');
  });

  // npm historically used booleans.
  it('ignores a deprecation that is not a string', () => {
    const json = `{"name":"x","deprecated":false,"versions":{"1.0.0":{"deprecated":true}}}`;
    expect(read(json)).toEqual({ name: 'x', versions: {} });
  });

  it('tolerates a document without versions or dist-tags', () => {
    expect(read('{"name":"x","time":{}}')).toEqual({
      name: 'x',
      time: {},
      versions: {},
    });
  });

  it.each(['null', '"nope"', '[]', '<html></html>', ''])(
    'returns null for %j, which is not an object',
    (body) => {
      expect(read(body)).toBeNull();
    },
  );

  // A response cut off halfway must not pass for a package with less in it.
  it('throws when the document is cut off, wherever that is', () => {
    const json = JSON.stringify(packument);
    for (let length = 1; length < json.length; length++) {
      expect(() => read(json.slice(0, length))).toThrow();
    }
  });
});
