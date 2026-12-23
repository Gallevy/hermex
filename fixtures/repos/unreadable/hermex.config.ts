import type { HermexConfigInput } from '../../../src/config/types.ts';

export default {
  releaseAge: { cacheDisabled: true },
  rules: {
    'no-packages': [
      { severity: 'error', patterns: ['lodash'], message: 'Use es-toolkit' },
    ],
    'no-outdated-packages': [{ severity: 'error', patterns: ['react'] }],
  },
} satisfies HermexConfigInput;
