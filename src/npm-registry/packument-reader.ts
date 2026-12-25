import type { RegistryPackageInfo } from './types';

/**
 * Reads the few packument fields hermex needs without building the rest.
 *
 * A packument averages 3 MB and can pass 20 MB, nearly all of it manifests
 * and READMEs that nothing here reads. `JSON.parse` turns all of it into
 * objects, for every package in flight at once. This walks the bytes, skips
 * the values nobody needs, and hands `JSON.parse` only the ones it keeps.
 */

const QUOTE = 0x22;
const COMMA = 0x2c;
const COLON = 0x3a;
const OPEN_ARRAY = 0x5b;
const BACKSLASH = 0x5c;
const CLOSE_ARRAY = 0x5d;
const OPEN_OBJECT = 0x7b;
const CLOSE_OBJECT = 0x7d;
const SPACE = 0x20;

/**
 * Keeps the fields the enricher reads (#215). Only deprecated versions keep
 * an entry under `versions`. `null` when the body is not a JSON object;
 * throws when it is a malformed or truncated one.
 */
export function readPackument(body: Uint8Array): RegistryPackageInfo | null {
  // A view, not a copy; `Buffer` for its fast `toString`.
  const json = Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  if (json[skipSpace(json, 0)] !== OPEN_OBJECT) return null;

  const doc: Record<string, unknown> = {};
  const versions: RegistryPackageInfo['versions'] = {};
  readObject(json, skipSpace(json, 0), (keyStart, keyEnd, start) => {
    const key = parse(json, keyStart, keyEnd) as string;
    if (key === 'versions' && json[start] === OPEN_OBJECT) {
      return readDeprecations(json, start, versions);
    }
    const end = skipValue(json, start);
    if (WANTED.has(key)) doc[key] = parse(json, start, end);
    return end;
  });

  return {
    name: doc['name'] as string,
    time: doc['time'] as Record<string, string>,
    versions,
    ...(typeof doc['deprecated'] === 'string'
      ? { deprecated: doc['deprecated'] }
      : {}),
    ...(doc['dist-tags'] && typeof doc['dist-tags'] === 'object'
      ? { 'dist-tags': doc['dist-tags'] as Record<string, string> }
      : {}),
  };
}

const WANTED = new Set(['name', 'time', 'dist-tags', 'deprecated']);

/** Fills `versions` from the manifests that carry a deprecation notice. */
function readDeprecations(
  json: Buffer,
  start: number,
  versions: RegistryPackageInfo['versions'],
): number {
  return readObject(json, start, (versionStart, versionEnd, manifest) => {
    if (json[manifest] !== OPEN_OBJECT) return skipValue(json, manifest);
    return readObject(json, manifest, (keyStart, keyEnd, value) => {
      const end = skipValue(json, value);
      if (isDeprecatedKey(json, keyStart, keyEnd)) {
        const deprecated = parse(json, value, end);
        if (typeof deprecated === 'string') {
          const version = parse(json, versionStart, versionEnd) as string;
          versions[version] = { deprecated };
        }
      }
      return end;
    });
  });
}

const DEPRECATED_KEY = Buffer.from('"deprecated"');

/** Compares bytes: decoding every manifest key would double the read time. */
function isDeprecatedKey(json: Buffer, start: number, end: number): boolean {
  return (
    end - start === DEPRECATED_KEY.length &&
    json.compare(DEPRECATED_KEY, 0, DEPRECATED_KEY.length, start, end) === 0
  );
}

/**
 * Calls `onEntry` with where each key starts and ends and its value starts. `onEntry` returns
 * where the value ends. Returns where the object ends.
 */
function readObject(
  json: Buffer,
  start: number,
  onEntry: (keyStart: number, keyEnd: number, valueStart: number) => number,
): number {
  let at = skipSpace(json, start + 1);
  if (json[at] === CLOSE_OBJECT) return at + 1;
  for (;;) {
    if (json[at] !== QUOTE) throw malformed();
    const keyStart = at;
    const keyEnd = skipString(json, at);
    at = skipSpace(json, keyEnd);
    if (json[at] !== COLON) throw malformed();
    at = skipSpace(json, onEntry(keyStart, keyEnd, skipSpace(json, at + 1)));
    if (json[at] === CLOSE_OBJECT) return at + 1;
    if (json[at] !== COMMA) throw malformed();
    at = skipSpace(json, at + 1);
  }
}

/** Where the value starting at `start` ends. */
function skipValue(json: Buffer, start: number): number {
  let depth = 0;
  const length = json.length;
  let at = start;
  while (at < length) {
    const byte = json[at];
    if (byte === QUOTE) {
      at = skipString(json, at);
      if (depth === 0) return at;
      continue;
    }
    if (byte === OPEN_OBJECT || byte === OPEN_ARRAY) depth++;
    else if (byte === CLOSE_OBJECT || byte === CLOSE_ARRAY) {
      if (depth === 0) return at;
      if (--depth === 0) return at + 1;
    } else if (byte === COMMA && depth === 0) return at;
    at++;
  }
  throw malformed();
}

/** Where the string whose opening quote is at `start` ends. */
function skipString(json: Buffer, start: number): number {
  const end = json.length;
  let at = start + 1;
  while (at < end) {
    const byte = json[at];
    if (byte === QUOTE) return at + 1;
    at += byte === BACKSLASH ? 2 : 1;
  }
  throw malformed();
}

function skipSpace(json: Buffer, start: number): number {
  let at = start;
  while ((json[at] as number) <= SPACE) at++;
  return at;
}

function parse(json: Buffer, start: number, end: number): unknown {
  return JSON.parse(json.toString('utf8', start, end));
}

function malformed(): Error {
  return new Error('Registry response is not valid JSON');
}
