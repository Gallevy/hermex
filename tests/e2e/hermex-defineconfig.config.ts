// @ts-expect-error -- Node loads this file directly, so the extension is required
import { defineConfig } from '../../src/index.ts';

export default defineConfig({
  output: { summary: 'log' as const },
});
