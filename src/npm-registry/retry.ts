import { mapPool } from '../utils/pool';

/** The wait before each retry pass: one entry per pass. */
const RETRY_WAITS_MS = [1_000, 3_000];

/** Failures in a row, with no answer between them, that mean the registry is down. */
const GIVE_UP_AFTER = 3;

/** A failure that asking again won't change, such as a `401`. */
export class PermanentLookupError extends Error {}

type Settled<R> = { ok: true; value: R } | { ok: false; error: unknown };

/**
 * Runs `lookup` over `items` and asks again for the ones that failed for a
 * temporary reason (#330). Results keep input order.
 *
 * Retries wait until every item had its first try, because lookups also fail
 * when the registry is busy. A retry pass stops when nothing answers, so an
 * outage doesn't cost a timeout per package again.
 */
export async function mapPoolWithRetries<T, R>(
  items: readonly T[],
  limit: number,
  lookup: (item: T) => Promise<R>,
): Promise<Settled<R>[]> {
  const settle = async (item: T): Promise<Settled<R>> => {
    try {
      return { ok: true, value: await lookup(item) };
    } catch (error) {
      return { ok: false, error };
    }
  };

  const results = await mapPool(items, limit, settle);
  // Internal and undocumented: the output review sets it.
  const skipWaits = process.env['HERMEX_FIXTURE_SKIP_RETRY_WAITS'] === '1';

  for (const waitMs of RETRY_WAITS_MS) {
    const pending = [...results.entries()].filter(
      ([, result]) =>
        !result.ok && !(result.error instanceof PermanentLookupError),
    );
    if (pending.length === 0) break;
    if (!skipWaits) await new Promise((resolve) => setTimeout(resolve, waitMs));

    let failuresInARow = 0;
    await mapPool(pending, limit, async ([index]) => {
      if (failuresInARow >= GIVE_UP_AFTER) return;
      const result = await settle(items[index] as T);
      failuresInARow = result.ok ? 0 : failuresInARow + 1;
      results[index] = result;
    });
    if (failuresInARow >= GIVE_UP_AFTER) break;
  }

  return results;
}
