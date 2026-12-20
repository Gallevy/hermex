// Imports two @acme packages: counts once for the pooled side, not twice.
import { Card } from '@acme/ui';
import { createTheme } from '@acme/core';

const theme = createTheme();

export function LegacyPage() {
  return <Card theme={theme} />;
}
