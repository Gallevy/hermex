import type { HermexConfigInput } from '../../../src/config/types.ts';

export default {
  registry: {
    cacheDisabled: true,
  },
  rules: {
    'no-outdated-packages': [
      { severity: 'error', patterns: ['react', '@hermex/widget-runtime'], scope: 'root' },
    ],
  },
  output: {
    components: false,
    versus: false,
  },
} satisfies HermexConfigInput;
