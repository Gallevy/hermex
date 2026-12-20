/**
 * Parsing and printing of file sizes share one unit table, so an accepted
 * unit is always a printable one. Binary multiples (1 KB = 1024 B), like the
 * `bytes` package; `kib`/`mib`/`gib` are accepted too.
 */
const UNIT_MULTIPLIERS: Record<string, number> = {
  b: 1,
  kb: 1024,
  kib: 1024,
  mb: 1024 ** 2,
  mib: 1024 ** 2,
  gb: 1024 ** 3,
  gib: 1024 ** 3,
};

/** Units {@link formatBytes} prints, smallest first. */
const DISPLAY_UNITS = ['B', 'KB', 'MB', 'GB'] as const;

const SIZE_PATTERN = /^(\d+(?:\.\d+)?)\s*(b|kb|kib|mb|mib|gb|gib)?$/;

/**
 * Parses a config file size into whole bytes: a byte count (`204800`) or a
 * size with a unit (`'200kb'`, `'1.5 MB'`). A unitless string is bytes.
 * Returns `null` for anything that is not a positive size.
 */
export function parseByteSize(input: string | number): number | null {
  if (typeof input === 'number') {
    if (!Number.isSafeInteger(input) || input <= 0) return null;
    return input;
  }

  const match = SIZE_PATTERN.exec(input.trim().toLowerCase());
  if (!match) return null;

  const bytes = Math.round(
    Number(match[1]) * (match[2] ? UNIT_MULTIPLIERS[match[2]] : 1),
  );
  return bytes > 0 ? bytes : null;
}

/**
 * Formats a byte count for display, using the largest unit that keeps the
 * value at or above 1 (e.g. `204800` → `200 KB`, `900` → `900 B`).
 */
export function formatBytes(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < DISPLAY_UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  // "200 KB", not "200.0 KB".
  const rounded = Math.round(value * 10) / 10;
  return `${rounded} ${DISPLAY_UNITS[unit]}`;
}
