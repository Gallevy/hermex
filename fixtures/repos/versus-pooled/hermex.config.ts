import type { HermexConfigInput } from '../../../src/config/types.ts';

/**
 * Three ways to say "the old @acme family vs @new/ds" (#206). The first two
 * must agree; the third drops @acme/icons with a negation, which is the
 * shape of "the icons are not part of this migration".
 */
export default {
  output: { packages: false, components: false, rules: false },
  versus: [
    {
      name: 'Design system (array)',
      packages: [['@acme/ui', '@acme/core', '@acme/icons'], '@new/ds'],
    },
    {
      name: 'Design system (glob)',
      packages: ['@acme/*', '@new/ds'],
    },
    {
      name: 'Design system (glob, icons excluded)',
      packages: [['@acme/*', '!@acme/icons'], '@new/ds'],
    },
  ],
} satisfies HermexConfigInput;
