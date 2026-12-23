export default {
  // fixtures/ has files that don't parse on purpose; comply can't pass on them (#129).
  excludes: ['**/node_modules/**', 'broken/**', 'repos/**'],
  rules: {
    'no-files': [{ severity: 'info', patterns: ['hermex.config.ts'] }],
  },
};
