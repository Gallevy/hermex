import type { HermexConfigInput } from '../../../src/config/types.ts';

export default {
  registry: { cacheDisabled: true },
  rules: {
    'no-packages': [
      { severity: 'error', patterns: ['lodash'], message: 'Use es-toolkit' },
    ],
    'no-outdated-packages': [{ severity: 'error', patterns: ['react'] }],
  },
} satisfies HermexConfigInput;
