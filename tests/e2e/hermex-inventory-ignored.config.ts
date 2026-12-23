// `packages.ignore` is a reporting filter, not an uninstall: the ignored
// package must drop out of no-packages *and* still satisfy
// require-packages, which reads the installed axis.
export default {
  // fixtures/ has files that don't parse on purpose; comply can't pass on them (#129).
  excludes: ['**/node_modules/**', 'broken/**', 'repos/**'],
  packages: {
    ignore: ['moment'],
  },
  rules: {
    'no-packages': [{ severity: 'error', patterns: ['moment'] }],
    'require-packages': [{ severity: 'error', patterns: ['moment'] }],
  },
  output: {
    format: 'json',
  },
};
