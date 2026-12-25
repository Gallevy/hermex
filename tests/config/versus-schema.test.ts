import { describe, expect, it } from 'vitest';
import { HermexConfigSchema } from '../../src/config/schema';

const parseVersus = (packages: unknown) =>
  HermexConfigSchema.safeParse({ versus: [{ name: 'g', packages }] });

// #206: a versus side is a name, a glob, or an array of either.
describe('versus schema', () => {
  it('accepts plain names, globs and pooled arrays as sides', () => {
    expect(parseVersus(['moment', 'date-fns']).success).toBe(true);
    expect(parseVersus(['@acme/*', '@new/ds']).success).toBe(true);
    expect(
      parseVersus([['@acme/ui', '@acme/core', '!@acme/icons'], '@new/ds'])
        .success,
    ).toBe(true);
  });

  it('still needs two sides, however many packages one side pools', () => {
    expect(parseVersus([['@acme/ui', '@acme/core']]).success).toBe(false);
  });

  it('rejects an empty pooled side', () => {
    expect(parseVersus([[], '@new/ds']).success).toBe(false);
  });

  // #274: `{ name, packages }` labels a side.
  it('accepts a named side next to the string and array forms', () => {
    expect(
      parseVersus([
        '@acme/old-ui',
        ['@acme/ui', '@acme/core'],
        { name: 'New UI', packages: ['@acme/new-ui', '@acme/new-ui-*'] },
      ]).success,
    ).toBe(true);
  });

  it.each([
    ['no name', { packages: ['@new/ds'] }],
    ['an empty name', { name: '', packages: ['@new/ds'] }],
    ['no packages', { name: 'New UI' }],
    ['empty packages', { name: 'New UI', packages: [] }],
    ['an unknown key', { name: 'New UI', packages: ['@new/ds'], color: 'red' }],
  ])('rejects a named side with %s', (_, side) => {
    expect(parseVersus(['@acme/ui', side]).success).toBe(false);
  });
});
