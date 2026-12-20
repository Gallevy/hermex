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
});
