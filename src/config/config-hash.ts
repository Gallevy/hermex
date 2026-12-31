import { createHash } from 'node:crypto';
import type { HermexConfig } from './types';

/**
 * Identifies the config a report was made with. `output` and `registry` are
 * left out: they decide how results are shown and fetched, not what they are.
 * A plugin counts by name only, because its code can't be hashed.
 */
export function hashConfig({
  output: _output,
  registry: _registry,
  ...config
}: HermexConfig): string {
  return createHash('sha256')
    .update(JSON.stringify(config))
    .digest('hex')
    .slice(0, 12);
}
