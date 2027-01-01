import { availableParallelism } from 'node:os';
import { describe, expect, it, vi } from 'vitest';
import { mapCpuPool, mapPool } from '../../src/utils/pool';

const tick = (ms: number) => new Promise((r) => setTimeout(r, ms));

vi.mock('node:os', () => ({ availableParallelism: vi.fn() }));

describe('mapPool', () => {
  it('returns results in input order, not completion order', async () => {
    const result = await mapPool([30, 1, 10], 3, async (ms) => {
      await tick(ms);
      return ms;
    });
    expect(result).toEqual([30, 1, 10]);
  });

  it('runs the other items while one is slow', async () => {
    const finished: number[] = [];
    await mapPool([0, 1, 2, 3], 2, async (i) => {
      await tick(i === 0 ? 40 : 1);
      finished.push(i);
    });
    expect(finished).toEqual([1, 2, 3, 0]);
  });

  it('handles an empty list', async () => {
    expect(await mapPool([], 8, async () => 1)).toEqual([]);
  });

  it('treats a limit below 1 as 1', async () => {
    expect(await mapPool([1, 2], 0, async (n) => n * 2)).toEqual([2, 4]);
  });

  it('rejects when an item rejects', async () => {
    await expect(
      mapPool([1, 2], 2, async (n) => {
        if (n === 2) throw new Error('boom');
        return n;
      }),
    ).rejects.toThrow('boom');
  });
});

describe('mapCpuPool', () => {
  it.each([
    { cores: 4, expected: 3 },
    { cores: 1, expected: 1 },
  ])(
    'runs $expected at once on $cores core(s)',
    async ({ cores, expected }) => {
      vi.mocked(availableParallelism).mockReturnValue(cores);
      let running = 0;
      let most = 0;
      const result = await mapCpuPool([1, 2, 3, 4, 5, 6], async (item) => {
        most = Math.max(most, ++running);
        await tick(1);
        running--;
        return item * 2;
      });
      expect(most).toBe(expected);
      expect(result).toEqual([2, 4, 6, 8, 10, 12]);
    },
  );
});
