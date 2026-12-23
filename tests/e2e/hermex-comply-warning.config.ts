// A warn-severity rule that will be violated (no .editorconfig in fixtures):
// passes `comply` (exit 0) but the official JSON status must be 'warning',
// not 'compliant' and not 'non-compliant' (#55).
export default {
  // fixtures/ has files that don't parse on purpose; comply can't pass on them (#129).
  excludes: ['**/node_modules/**', 'broken/**', 'repos/**'],
  rules: {
    'require-files': [{ severity: 'warn', patterns: ['.editorconfig'] }],
  },
  output: {
    format: 'json',
  },
};
