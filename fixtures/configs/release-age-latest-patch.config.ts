import type { HermexConfigInput } from '../../src/config/types.ts';
import base from './release-age.config.ts';

export default {
  ...base,
  rules: {
    ...base.rules,
    // The same policy, plus one entry that changes only how react's
    // Minimum target is chosen. Listed last so it governs react
    // (last match wins); severity stays at the baseline's 'warn'.
    'no-outdated-packages': [
      ...base.rules['no-outdated-packages'],
      { severity: 'warn', patterns: ['react'], target: 'latest-patch' },
    ],
  },
} satisfies HermexConfigInput;
