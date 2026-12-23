import type { HermexConfigInput } from '../../src/config/types.ts';

/**
 * Runs over `repos/compliant`. hermex's own rules find a warning and an info,
 * then `fake-linter` adds an error, so the order things are found in and the
 * order by severity differ. `reporter` prints the list a plugin receives.
 */
export default {
  rules: {
    'require-files': [
      { severity: 'warn', patterns: ['CHANGELOG.md'] },
      { severity: 'info', patterns: ['SECURITY.md'] },
    ],
  },
  plugins: [
    {
      name: 'fake-linter',
      hooks: {
        onRunComplete(ctx) {
          ctx.violations.add({
            ruleId: 'prefer-const',
            severity: 'info',
            message: '`count` is never reassigned',
            location: { file: 'src/app.tsx', line: 4 },
          });
          ctx.violations.add({
            ruleId: 'no-debugger',
            severity: 'error',
            message: '`debugger` statement is not allowed',
            location: { file: 'src/app.tsx', line: 3 },
          });
        },
      },
    },
    {
      name: 'reporter',
      hooks: {
        onRunComplete(ctx) {
          for (const v of ctx.inventory.violations) {
            ctx.logger.info(`${v.severity} ${v.ruleId}`);
          }
        },
      },
    },
  ],
} satisfies HermexConfigInput;
