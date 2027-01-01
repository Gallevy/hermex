import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  mapPoolWithRetries,
  PermanentLookupError,
} from '../../src/npm-registry/retry';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** Runs to the end, skipping the waits. */
async function run<T>(
  items: T[],
  lookup: (item: T) => Promise<unknown>,
  limit = 4,
) {
  const pending = mapPoolWithRetries(items, limit, lookup);
  await vi.runAllTimersAsync();
  return pending;
}

const down = new Error('down');

describe('mapPoolWithRetries (#330)', () => {
  it('asks again only for the items that failed, and keeps input order', async () => {
    const calls: string[] = [];
    const results = await run(['a', 'b', 'c'], async (item) => {
      calls.push(item);
      if (item === 'b' && calls.length <= 3) throw down;
      return item.toUpperCase();
    });

    expect(calls).toEqual(['a', 'b', 'c', 'b']);
    expect(results).toEqual([
      { ok: true, value: 'A' },
      { ok: true, value: 'B' },
      { ok: true, value: 'C' },
    ]);
  });

  it('waits 1 second, then 3, and reports the failure after the third try', async () => {
    const lookup = vi.fn().mockRejectedValue(down);
    const pending = mapPoolWithRetries(['a'], 4, lookup);

    await vi.advanceTimersByTimeAsync(999);
    expect(lookup).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(lookup).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2_999);
    expect(lookup).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(lookup).toHaveBeenCalledTimes(3);

    expect(await pending).toEqual([{ ok: false, error: down }]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('tries as often without waiting when the output review asks for it', async () => {
    vi.stubEnv('HERMEX_FIXTURE_SKIP_RETRY_WAITS', '1');
    const lookup = vi.fn().mockRejectedValue(down);

    // The fake clock never moves, so any wait would hang here.
    expect(await mapPoolWithRetries(['a'], 4, lookup)).toEqual([
      { ok: false, error: down },
    ]);
    expect(lookup).toHaveBeenCalledTimes(3);
  });

  it('never retries a permanent failure', async () => {
    const lookup = vi.fn().mockRejectedValue(new PermanentLookupError('401'));
    const [result] = await run(['a'], lookup);
    expect(result?.ok).toBe(false);
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it('stops retrying when the registry answers nothing', async () => {
    const lookup = vi.fn().mockRejectedValue(down);
    const items = Array.from({ length: 100 }, (_, i) => i);
    const results = await run(items, lookup, 1);

    // 100 first tries, then 3 retries in a row that all fail.
    expect(lookup).toHaveBeenCalledTimes(103);
    expect(results.every((result) => !result.ok)).toBe(true);
  });

  it('keeps retrying as long as some lookups are answered', async () => {
    const tries = new Map<number, number>();
    const items = Array.from({ length: 40 }, (_, i) => i);
    const results = await run(
      items,
      async (item) => {
        const count = (tries.get(item) ?? 0) + 1;
        tries.set(item, count);
        // Every third answers on its second try, the rest on their third.
        if (count < (item % 3 === 0 ? 2 : 3)) throw down;
        return item;
      },
      1,
    );
    expect(results.every((result) => result.ok)).toBe(true);
  });
});
