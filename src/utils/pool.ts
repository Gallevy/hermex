import { availableParallelism } from 'node:os';

/**
 * Maps `items` through `fn` with at most `limit` calls in flight, starting
 * the next as soon as one settles. Results keep input order, so output does
 * not depend on which request finishes first.
 */
export async function mapPool<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  let next = 0;

  async function worker(): Promise<void> {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index] as T, index);
    }
  }

  const workers = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workers }, worker));
  return results;
}

/**
 * `mapPool` for work that keeps a core busy, such as a child process. Uses
 * every core but one, like Vitest. Network calls mostly wait, so give those
 * their own limit with `mapPool`.
 */
export function mapCpuPool<T, R>(
  items: readonly T[],
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  return mapPool(items, availableParallelism() - 1, fn);
}
