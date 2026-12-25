export default {
  includes: ['nonexistent/**/*.tsx'],
  rules: {
    'no-packages': [{ severity: 'error', patterns: ['react'] }],
  },
};
