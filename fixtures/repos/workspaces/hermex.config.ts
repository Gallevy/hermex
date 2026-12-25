import type { HermexConfigInput } from '../../../src/config/types.ts';

export default {
  registry: {
    cacheDisabled: true,
  },
  rules: {
    'no-packages': [{ severity: 'error', patterns: ['moment'] }],
    'no-outdated-packages': [{ severity: 'error', patterns: ['react'] }],
  },
  output: {
    components: false,
    versus: false,
  },
} satisfies HermexConfigInput;
