import { stripVTControlCharacters } from 'node:util';
import type { Ora } from 'ora';
import { describe, expect, it, vi } from 'vitest';
import { registryProgress } from '../../src/commands/registry-progress';

function setup(isEnabled = true) {
  const start = vi.fn();
  const succeed = vi.fn();
  const spinner = { isEnabled, start, succeed } as unknown as Ora;
  return { events: registryProgress(spinner), start, succeed };
}

describe('registryProgress', () => {
  it.each([
    [true, 'Fetching release age from registry...'],
    [false, 'Checking the registry for deprecated packages...'],
  ])('says why it asks (forReleaseAge: %s)', (forReleaseAge, message) => {
    const { events, start } = setup();
    events.onRegistryStart?.({ forReleaseAge });
    expect(start).toHaveBeenCalledExactlyOnceWith(message);
  });

  it('starts nothing on a disabled spinner', () => {
    const { events, start } = setup(false);
    events.onRegistryStart?.({ forReleaseAge: true });
    expect(start).not.toHaveBeenCalled();
  });

  it.each([
    [true, 0, 0, 'Release age fetched'],
    [false, 0, 1, 'Registry checked (1 lookup failed)'],
    [
      false,
      3,
      2,
      'Registry checked (3 not found in the registry, 2 lookups failed)',
    ],
  ])(
    'sums up the lookups (forReleaseAge: %s, notFound: %i, failed: %i)',
    (forReleaseAge, notFound, lookupsFailed, message) => {
      const { events, succeed } = setup();
      events.onRegistryFinish?.({ forReleaseAge, notFound, lookupsFailed });
      expect(stripVTControlCharacters(succeed.mock.calls[0][0])).toBe(message);
    },
  );
});
