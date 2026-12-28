import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import {
  buildComment,
  buildSite,
  caseDoc,
  diffHunks,
  hasNoBaseline,
  INVARIANTS,
  recordReference,
  scrub,
  SITE_STYLE,
  unifiedDiff,
  resolveConfigs,
  runBaseline,
} from '../../scripts/output-review';
import type { CaseResult, FixtureCase } from '../../scripts/output-review';

const ROOT = resolve(__dirname, '../..');
const ESC = String.fromCharCode(27);

/**
 * The scrubber decides what a baseline records. A gap in it makes every run
 * differ and the review unusable; an over-broad rule silently erases a real
 * regression from the diff. Both failure modes are invisible from the
 * runner's own output, which is why they're pinned here.
 */
describe('scrub', () => {
  it("replaces hermex's own version so a release does not touch every baseline", () => {
    expect(scrub('hermex v2.11.0\n')).toBe('hermex v<version>\n');
    expect(scrub('hermex v3.0.0-beta.1\n')).toBe('hermex v<version>\n');
  });

  it('collapses the commit the reference worktree is named after', () => {
    // A stack trace out of the reference CLI carries the SHA it was built
    // from, which changes every time the target branch moves — the same
    // class of noise as the version above, and it lands in stderr.txt.
    const trace =
      'at <repo>/.output-review/reference/dd78b0600bccbcf0b1344519f4bb91e52e401c0d/dist/cli.mjs:1:1';
    expect(scrub(trace)).toBe(
      'at <repo>/.output-review/reference/<sha>/dist/cli.mjs:1:1',
    );
  });

  it('leaves package versions in the tables alone', () => {
    const row = '│ react                           │ 18.3.1  │';
    expect(scrub(row)).toBe(row);
  });

  it('replaces the top-level JSON version but not a package entry version', () => {
    const payload = [
      '{',
      '  "version": "2.11.0",',
      '  "packages": [',
      '    {',
      '      "packageName": "react",',
      '      "version": "18.3.1"',
      '    }',
      '  ]',
      '}',
    ].join('\n');
    const scrubbed = scrub(payload);
    expect(scrubbed).toContain('  "version": "<version>"');
    expect(scrubbed).toContain('      "version": "18.3.1"');
  });

  it('replaces the times a JSON report carries', () => {
    expect(
      scrub(
        '{\n  "scannedAt": "2026-12-28T22:36:17.570Z",\n  "registryCheckedAt": "2026-12-28T22:36:18.474Z"\n}',
      ),
    ).toBe('{\n  "scannedAt": "<time>",\n  "registryCheckedAt": "<time>"\n}');
  });

  it('makes absolute repo paths relative and normalizes separators', () => {
    expect(scrub(`${ROOT}/fixtures/broken/unparseable.tsx`)).toBe(
      '<repo>/fixtures/broken/unparseable.tsx',
    );
    expect(scrub('broken\\unparseable.tsx')).toBe('broken/unparseable.tsx');
  });

  it('replaces the process id a Node warning would carry', () => {
    expect(scrub('(node:12345) Warning')).toBe('(node:<pid>) Warning');
  });

  it('normalizes CRLF, so a Windows capture matches a Linux one', () => {
    expect(scrub('a\r\nb\r\n')).toBe('a\nb\n');
  });
});

describe('unifiedDiff', () => {
  it('emits nothing at all when the text is unchanged', () => {
    const text = Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n');
    expect(unifiedDiff('stdout.txt', text, text)).toBe('');
  });

  it('labels the two sides target and current rather than a and b', () => {
    const diff = unifiedDiff('stdout.txt', 'a', 'b');
    expect(diff.split('\n').slice(0, 2)).toEqual([
      '--- target/stdout.txt',
      '+++ current/stdout.txt',
    ]);
  });

  it('marks a changed line and keeps surrounding context', () => {
    const before = ['a', 'b', 'c', 'd', 'e'].join('\n');
    const after = ['a', 'b', 'X', 'd', 'e'].join('\n');
    const diff = unifiedDiff('stdout.txt', before, after);
    expect(diff).toContain('-c');
    expect(diff).toContain('+X');
    expect(diff).toContain(' b');
    expect(diff).toContain(' d');
  });

  it('treats an empty side as no lines rather than one blank line', () => {
    const diff = unifiedDiff('summary.md', '', 'only line');
    expect(diff).toContain('+only line');
    expect(diff.split('\n').filter((l) => l === '-')).toEqual([]);
  });

  it('elides unchanged regions far from any change', () => {
    const before = Array.from({ length: 40 }, (_, i) => `line ${i}`);
    const after = [...before];
    after[20] = 'changed';
    const diff = unifiedDiff('stdout.txt', before.join('\n'), after.join('\n'));
    expect(diff).not.toContain(' line 0\n');
    expect(diff).toContain(' line 19');
  });

  /**
   * The bare `@@` this used to emit said only "something was skipped". The
   * numbers are the part that lets a reviewer find the changed line in the
   * baseline file instead of counting from the top — so they are pinned.
   */
  describe('hunk headers', () => {
    const hunks = (diff: string) =>
      diff.split('\n').filter((line) => line.startsWith('@@'));

    it('states where the hunk starts and how many lines it covers', () => {
      const before = Array.from({ length: 40 }, (_, i) => `line ${i}`);
      const after = [...before];
      after[20] = 'changed';
      const diff = unifiedDiff(
        'stdout.txt',
        before.join('\n'),
        after.join('\n'),
      );
      // Line 21 is `line 20` 1-based; three lines of context either side
      // makes a seven-line hunk starting at line 18 on both sides.
      expect(hunks(diff)).toEqual(['@@ -18,7 +18,7 @@']);
    });

    it('counts the two sides separately when lines are added', () => {
      const before = ['a', 'b', 'c'].join('\n');
      const after = ['a', 'b', 'b2', 'b3', 'c'].join('\n');
      expect(hunks(unifiedDiff('stdout.txt', before, after))).toEqual([
        '@@ -1,3 +1,5 @@',
      ]);
    });

    it('opens one hunk per change region rather than one for the file', () => {
      const before = Array.from({ length: 60 }, (_, i) => `line ${i}`);
      const after = [...before];
      after[10] = 'first';
      after[50] = 'second';
      const diff = unifiedDiff(
        'stdout.txt',
        before.join('\n'),
        after.join('\n'),
      );
      expect(hunks(diff)).toEqual(['@@ -8,7 +8,7 @@', '@@ -48,7 +48,7 @@']);
    });

    it('starts at 0 on the side where the file does not exist', () => {
      const added = unifiedDiff('summary.md', '', ['x', 'y'].join('\n'));
      expect(hunks(added)).toEqual(['@@ -0,0 +1,2 @@']);

      const removed = unifiedDiff('summary.md', ['x', 'y'].join('\n'), '');
      expect(hunks(removed)).toEqual(['@@ -1,2 +0,0 @@']);
    });
  });
});

/**
 * Every `@@` header a reviewer reads is built from these numbers, and they
 * are what turn an elision into something navigable — "the changed line is
 * near line 18 of the baseline" rather than "some lines were skipped". A
 * hunk whose `oldStart` is off by one sends the reader to the wrong place
 * while looking entirely correct, which is the worst kind of wrong.
 */
describe('diffHunks', () => {
  it('reports no hunks when the two sides are identical', () => {
    expect(diffHunks('a\nb\nc', 'a\nb\nc')).toEqual([]);
  });

  it('anchors a hunk at its first baseline line', () => {
    const before = Array.from({ length: 40 }, (_, i) => `line ${i}`);
    const after = [...before];
    after[20] = 'changed';
    const [hunk, ...rest] = diffHunks(before.join('\n'), after.join('\n'));
    expect(rest).toEqual([]);
    expect(hunk.oldStart).toBe(18);
    expect(hunk.oldCount).toBe(7);
    // The linked range is oldStart..oldStart+oldCount-1, and `line 20` sits
    // at baseline line 21 — inside it.
    expect(hunk.oldStart + hunk.oldCount - 1).toBe(24);
  });

  it('counts additions and deletions separately per hunk', () => {
    const [hunk] = diffHunks('a\nb\nc', 'a\nb\nb2\nb3\nc');
    expect(hunk.rows.filter((row) => row.sign === '+')).toHaveLength(2);
    expect(hunk.rows.filter((row) => row.sign === '-')).toHaveLength(0);
  });

  it('leaves no baseline lines to link at for a newly written file', () => {
    const [hunk] = diffHunks('', 'x\ny');
    expect(hunk.oldCount).toBe(0);
    expect(hunk.oldStart).toBe(0);
  });

  it('keeps distant changes in separate hunks so each gets its own link', () => {
    const before = Array.from({ length: 60 }, (_, i) => `line ${i}`);
    const after = [...before];
    after[10] = 'first';
    after[50] = 'second';
    const found = diffHunks(before.join('\n'), after.join('\n'));
    expect(found.map((hunk) => hunk.oldStart)).toEqual([8, 48]);
  });
});

function fixtureCase(
  overrides: Partial<FixtureCase> & { name: string },
): FixtureCase {
  return {
    proves: 'a thing worth proving',
    cwd: '.',
    args: ['scan'],
    expectExit: 0,
    ...overrides,
  };
}

function caseResult(
  fixture: FixtureCase,
  artifacts: Record<string, string> = {},
  diff = '',
): CaseResult {
  return {
    fixture,
    artifacts: { 'exit-code.txt': `${fixture.expectExit}\n`, ...artifacts },
    raw: { stdout: '', stderr: '' },
    changed: diff ? ['stdout.txt'] : [],
    added: [],
    removed: [],
    fileDiffs: [],
    diff,
  };
}

/**
 * The dossier is what the PR comment sends a reviewer to, and it is
 * generated — so a field that silently stops being rendered produces a page
 * that looks complete and is not. The `case-docs-are-current` invariant
 * catches drift between the file and the generator; these pin what the
 * generator is supposed to say in the first place.
 */
describe('caseDoc', () => {
  it('records the command with the scratch directory left symbolic', () => {
    const doc = caseDoc(
      fixtureCase({
        name: 'comply-summary-file',
        args: ['comply', '--summary-file', '{OUT}/summary.md'],
        writes: ['summary.md'],
      }),
    );
    // The resolved path is a temp directory that differs every run — naming
    // it would be both meaningless and a scrubber leak.
    expect(doc).toContain('hermex comply --summary-file $OUT/summary.md');
    expect(doc).not.toContain('{OUT}');
  });

  it('says a case runs on schema defaults when no config is loaded', () => {
    // Mirrors src/config/loader.ts, which does not walk up: the lock-file
    // repos have no hermex.config.ts of their own, so claiming they use the
    // primary one would be a lie a reviewer might act on.
    const doc = caseDoc(
      fixtureCase({ name: 'lockfile-npm', cwd: 'repos/lockfile-npm' }),
    );
    expect(doc).toContain('schema defaults');
  });

  it('links the explicit config a case names', () => {
    const doc = caseDoc(
      fixtureCase({
        name: 'scan-human-minimal',
        args: ['scan', '--config', 'configs/minimal.config.ts'],
      }),
    );
    expect(doc).toContain('(../configs/minimal.config.ts)');
  });

  it('states the absences a reviewer would otherwise have to notice', () => {
    const doc = caseDoc(
      fixtureCase({ name: 'minimal', absent: ['📦 Packages', '🔍 Rules'] }),
    );
    expect(doc).toContain('Must not appear in stdout');
    expect(doc).toContain('`📦 Packages`');
    expect(doc).toContain('`🔍 Rules`');
  });

  it('carries the hand-written notes the generator cannot derive', () => {
    const doc = caseDoc(
      fixtureCase({ name: 'noted', notes: 'Look at the ordering first.' }),
    );
    expect(doc).toContain('Look at the ordering first.');
  });

  it('is a pure function of the case, so the freshness check is stable', () => {
    const fixture = fixtureCase({ name: 'stable' });
    expect(caseDoc(fixture)).toBe(caseDoc(fixture));
  });
});

/**
 * One page per case is the point of the site: two cases cannot be confused
 * for each other if they were never on the same page.
 */
describe('buildSite', () => {
  const results = [
    caseResult(fixtureCase({ name: 'alpha' }), { 'stdout.txt': 'a\n' }),
    caseResult(
      fixtureCase({ name: 'beta' }),
      { 'stdout.txt': 'b\n' },
      [
        '--- baseline/stdout.txt',
        '+++ current/stdout.txt',
        '@@ -1,1 +1,1 @@',
        '-a',
        '+b',
      ].join('\n'),
    ),
  ];

  it('writes Markdown — an index plus one page per case', () => {
    const site = buildSite(results, [], null);
    expect([...site.keys()].sort()).toEqual([
      'alpha.md',
      'beta.md',
      'index.md',
    ]);
  });

  it('links every case from the index at its rendered .html path', () => {
    // Jekyll turns foo.md into foo.html, so the links have to name the
    // rendered page rather than the source that produced it.
    const index = buildSite(results, [], null).get('index.md') ?? '';
    expect(index).toContain('(./alpha.html)');
    expect(index).toContain('(./beta.html)');
  });

  it('keeps a case page to its own case', () => {
    const alpha = buildSite(results, [], null).get('alpha.md') ?? '';
    expect(alpha).toContain('alpha');
    expect(alpha).not.toContain('beta.html');
  });

  it('gives every page front matter so the theme applies', () => {
    for (const page of buildSite(results, [], null).values()) {
      expect(page.startsWith('---\nlayout: default\n')).toBe(true);
    }
  });

  it('escapes quotes in a title so the front matter stays valid YAML', () => {
    const page =
      buildSite([caseResult(fixtureCase({ name: 'has"quote' }))], [], null).get(
        'has"quote.md',
      ) ?? '';
    expect(page).toContain('title: "has\\"quote — Output Review"');
  });

  /**
   * Jekyll runs Liquid before Markdown, so a stray `{{` anywhere in captured
   * CLI output would fail the build — for every PR at once, not only the one
   * that introduced it. Every page body is wrapped for that reason, and this
   * is the test that stops someone removing the wrapper as noise.
   */
  it('wraps page bodies so Liquid never parses captured output', () => {
    const hostile = [
      caseResult(fixtureCase({ name: 'hostile' }), {
        'stdout.txt': 'a {{ template }} and a {% tag %}\n',
      }),
    ];
    const page = buildSite(hostile, [], null).get('hostile.md') ?? '';
    expect(page).toContain('{% raw %}');
    expect(page.trimEnd().endsWith('{% endraw %}')).toBe(true);
    expect(page.indexOf('{% raw %}')).toBeLessThan(
      page.indexOf('a {{ template }}'),
    );
  });

  it('puts the diff in a diff fence, so colouring comes from the theme', () => {
    const beta = buildSite(results, [], null).get('beta.md') ?? '';
    expect(beta).toContain('```diff');
    expect(beta).toContain('-a');
    expect(beta).toContain('+b');
  });

  it('inlines the config a case ran under, resolved rather than as authored', async () => {
    // "What policy produced this output?" is the one question a diff cannot
    // answer, and a reviewer who has to open another tab mostly does not.
    //
    // Resolved, because every fixture config composes: printing the source
    // of `minimal.config.ts` answers the question with `...base`, which is
    // not an answer. The rules below live only in `fixtures/hermex.config.ts`
    // and reaching them proves the spread was applied.
    const fixture = fixtureCase({
      name: 'configured',
      args: ['scan', '--config', 'configs/minimal.config.ts'],
    });
    await resolveConfigs([fixture]);

    const page =
      buildSite([caseResult(fixture)], [], null).get('configured.md') ?? '';

    expect(page).toContain('## Config');
    // Authored in minimal.config.ts itself.
    expect(page).toContain('"summary": "log"');
    // Inherited from the base config it spreads — absent from its source.
    expect(page).toContain('"no-packages"');
    expect(page).not.toContain('...base');
  });

  /**
   * `> [!WARNING]` is a github.com extension, not Markdown. Jekyll prints it
   * as literal text, which is how a broken invariant — the loudest thing
   * this tool has to say — came out as a grey blockquote reading "[!WARNING]".
   */
  it('renders breaches as an HTML callout rather than a GitHub alert', () => {
    const breach = {
      invariant: INVARIANTS[0],
      detail: 'alpha disagrees with beta',
    };
    const index = buildSite(results, [breach], null).get('index.md') ?? '';
    expect(index).not.toContain('[!WARNING]');
    expect(index).toContain('class="or-callout"');
    expect(index).toContain('alpha disagrees with beta');
  });

  it('escapes breach text so a case name cannot break the callout', () => {
    const breach = {
      invariant: INVARIANTS[0],
      detail: 'saw <script>alert(1)</script>',
    };
    const index = buildSite(results, [breach], null).get('index.md') ?? '';
    expect(index).not.toContain('<script>');
    expect(index).toContain('&lt;script&gt;');
  });

  it('heads a case page with the verdict alone, in italics', () => {
    // Which artifact moved is answered by the diff below it; naming it in
    // the headline is a detail competing with the thing it describes.
    const beta = buildSite(results, [], null).get('beta.md') ?? '';
    expect(beta).toContain('_changed_');
    expect(beta).not.toContain('_changed: stdout.txt_');
  });

  /**
   * kramdown treats the contents of a block-level HTML element as literal
   * HTML unless told otherwise, so without `markdown="1"` every artifact
   * rendered as one run-on line of backticks instead of a code block.
   */
  it('marks the artifact blocks so kramdown renders the fences inside', () => {
    const alpha = buildSite(results, [], null).get('alpha.md') ?? '';
    expect(alpha).toContain('<details markdown="1">');
  });

  /**
   * The index used to end with an "All cases" table repeating every changed
   * case the "Changed" table above had just listed — the same case twice on
   * one page, the second time with nothing to say about it.
   */
  it('lists only the unchanged cases below the changed ones', () => {
    const index = buildSite(results, [], null).get('index.md') ?? '';
    expect(index).toContain('## Unchanged (1)');
    expect(index).not.toContain('## All cases');
    // `beta` is the changed case: linked once, from the "Changed" table.
    expect(index.split('(./beta.html)')).toHaveLength(2);
    expect(index.split('(./alpha.html)')).toHaveLength(2);
  });

  it('drops the unchanged section entirely when every case changed', () => {
    const index = buildSite([results[1]], [], null).get('index.md') ?? '';
    expect(index).not.toContain('## Unchanged');
  });

  it('says so plainly when a case runs on schema defaults', () => {
    const page =
      buildSite(
        [caseResult(fixtureCase({ name: 'bare', cwd: 'repos/lockfile-npm' }))],
        [],
        null,
      ).get('bare.md') ?? '';
    expect(page).toContain('schema defaults');
  });
});

/**
 * Rouge (the syntax highlighter jekyll-theme-primer's Markdown renders
 * fenced code through) wraps every block as `.highlight > pre.highlight`,
 * and Primer's own stylesheet styles the *inner* pre via the selector
 * `.markdown-body .highlight pre` (two classes + a tag). A dark-mode
 * override written as `.markdown-body pre { background-color: ... }` (one
 * class + a tag) is less specific and silently loses regardless of source
 * order, leaving every code, diff and config block on the site — the
 * entire comparison a reviewer opens the page to read — with light text on
 * Primer's light background. This pins the selector that fixes it so the
 * mismatch can't come back unnoticed.
 */
describe('SITE_STYLE dark mode', () => {
  it('overrides the pre background at the same specificity Primer\'s own "highlight pre" selector uses', () => {
    expect(SITE_STYLE).toContain('.markdown-body .highlight pre {');
  });

  it('sets a dark background and light text together on that selector', () => {
    const start = SITE_STYLE.indexOf('.markdown-body .highlight pre {');
    const block = SITE_STYLE.slice(start, SITE_STYLE.indexOf('}', start));
    expect(block).toContain('background-color: #161b22');
    expect(block).toContain('color: #c9d1d9');
  });

  it('places the override inside the prefers-color-scheme: dark block, not globally', () => {
    const darkStart = SITE_STYLE.indexOf('prefers-color-scheme: dark');
    const selectorIndex = SITE_STYLE.indexOf('.markdown-body .highlight pre {');
    expect(darkStart).toBeGreaterThan(-1);
    expect(selectorIndex).toBeGreaterThan(darkStart);
  });

  /**
   * The background fix above only reaches text Rouge left untagged. Every
   * token inside a block carries a class Primer colours for a light
   * background, so the config block — JSON, and so almost entirely tokens —
   * stayed navy-on-near-black after the page around it went dark.
   */
  it('recolours the syntax tokens a JSON block is made of', () => {
    const dark = SITE_STYLE.slice(
      SITE_STYLE.indexOf('prefers-color-scheme: dark'),
    );
    // Strings, numbers and object keys: what a resolved config consists of.
    for (const token of ['.s2', '.mi', '.nt', '.p', '.kc']) {
      const selector = `.markdown-body .highlight ${token}`;
      // Either mid-list in a selector group, or last in one.
      const declared =
        dark.includes(`${selector},\n`) || dark.includes(`${selector} {`);
      expect(declared, selector).toBe(true);
    }
  });
});

/**
 * A unified diff has three kinds of line and only two are a change. Rouge
 * tags the `---`/`+++` file headers with the same classes as a removed and
 * an added line, so without these they read as content rather than as the
 * signposts they are.
 */
describe('SITE_STYLE diff markers', () => {
  const blue = (selector: string): string => {
    const start = SITE_STYLE.indexOf(selector);
    expect(start).toBeGreaterThan(-1);
    return SITE_STYLE.slice(start, SITE_STYLE.indexOf('}', start));
  };

  it('colours the @@ hunk header blue rather than leaving it grey', () => {
    expect(blue('.markdown-body .highlight .gu {')).toContain('color: #0550ae');
  });

  it('colours the --- and +++ file headers blue, not red and green', () => {
    // Position is all that separates them from a real -/+ line: they are the
    // first two spans of the block, and `renderHunks` always emits both.
    const rule = blue('.markdown-body .highlight .gd:first-child,');
    expect(rule).toContain('.gd:first-child + .gi');
    expect(rule).toContain('color: #0550ae');
    expect(rule).toContain('background-color: transparent');
  });

  it('keeps the markers blue in dark mode too', () => {
    const dark = SITE_STYLE.slice(
      SITE_STYLE.indexOf('prefers-color-scheme: dark'),
    );
    expect(dark).toContain('.markdown-body .highlight .gu {');
    expect(dark).toContain('.markdown-body .highlight .gd:first-child,');
    // Higher specificity than the plain `.markdown-body .gd` red above it,
    // so source order cannot repaint the header.
    expect(dark.indexOf('.markdown-body .gd {')).toBeLessThan(
      dark.indexOf('.markdown-body .highlight .gd:first-child,'),
    );
  });
});

/**
 * A reference build that produced no output is the one state the report used
 * to render as an ordinary diff, and it is the state where that is most
 * dangerous: the reviewer is being asked for `output:approved` over a `+40
 * −22` whose left-hand side does not exist (#178). Nothing else can catch
 * this regressing — a detection that silently stopped firing would look
 * exactly like a PR whose reference happened to work.
 */
describe('hasNoBaseline', () => {
  const withReference = (
    reference: { status: number; stdout: string; stderr?: string },
    currentStdout: string,
  ): CaseResult => ({
    ...caseResult(fixtureCase({ name: 'subject' }), {
      'stdout.txt': currentStdout,
    }),
    raw: { stdout: currentStdout, stderr: '' },
    reference: {
      status: reference.status,
      raw: { stdout: reference.stdout, stderr: reference.stderr ?? '' },
    },
  });

  it('flags a reference that printed nothing where this tree printed output', () => {
    const result = withReference(
      { status: 1, stdout: '', stderr: 'ZodError: unrecognized_keys\n' },
      '🔴 Not compliant\n',
    );
    expect(hasNoBaseline(result)).toBe(true);
  });

  it('does not flag a case both sides are silent about', () => {
    // The false positive that matters: a case legitimately printing only to
    // stderr agrees with its reference, and there is nothing to warn about.
    expect(hasNoBaseline(withReference({ status: 2, stdout: '' }, ''))).toBe(
      false,
    );
  });

  it('does not flag a reference that printed only the version banner', () => {
    // createCommandContext writes `hermex v<version>` and the spinner to
    // stdout for human format, so a reference that got as far as starting is
    // never silent. The predicate has to stay on the right side of that.
    const result = withReference(
      { status: 1, stdout: 'hermex v<version>\n✖ No files found\n' },
      'hermex v<version>\n🔴 Not compliant\n',
    );
    expect(hasNoBaseline(result)).toBe(false);
  });

  it('says nothing when no reference ran at all', () => {
    const result = caseResult(fixtureCase({ name: 'unit' }), {
      'stdout.txt': 'x\n',
    });
    expect(hasNoBaseline(result)).toBe(false);
  });
});

/**
 * Detecting it is half the job; the other half is that a reviewer cannot
 * miss it on any of the surfaces a case is rendered on.
 */
describe('reporting a missing baseline', () => {
  const noBaseline = (name: string, currentStdout = '🔴 Not compliant\n') => ({
    ...caseResult(fixtureCase({ name }), { 'stdout.txt': currentStdout }, 'd'),
    raw: { stdout: currentStdout, stderr: '' },
    reference: {
      status: 1,
      raw: {
        stdout: '',
        // Coloured, because comply's failure path is a red spinner.fail and
        // this text ends up in the job summary and on gh-pages.
        stderr: `${ESC}[31mZodError: unrecognized_keys${ESC}[39m\n`,
      },
    },
  });

  it('marks the comment row instead of printing totals for it', () => {
    const comment = buildComment([noBaseline('all-rule-types')], []);
    expect(comment).toContain('**no baseline**');
    // The shape the issue reported: a plain +N −M row a reviewer reads as an
    // ordinary output change.
    expect(comment).not.toMatch(/\| \+\d+ −\d+ \|/);
  });

  it('counts it separately from a changed case in the comment headline', () => {
    expect(buildComment([noBaseline('all-rule-types')], [])).toContain(
      '1 with no baseline',
    );
  });

  it('tells the comment reader the marked cases cannot be diffed', () => {
    const comment = buildComment([noBaseline('all-rule-types')], []);
    expect(comment).toContain('cannot be diffed');
    expect(comment).toContain('output:approved');
  });

  it('carries a note naming the cases, without the broken-invariant callout', () => {
    const comment = buildComment([noBaseline('all-rule-types')], []);
    expect(comment).toContain('No baseline for 1 case(s)');
    expect(comment).toContain('`all-rule-types`');
    // Not an invariant breach: the red callout has to keep meaning "defect".
    expect(comment).not.toContain('[!WARNING]');
  });

  it('gives the case page the reference stderr, stripped of colour', () => {
    const page =
      buildSite([noBaseline('all-rule-types')], [], null).get(
        'all-rule-types.md',
      ) ?? '';
    expect(page).toContain('## No baseline');
    expect(page).toContain('ZodError: unrecognized_keys');
    expect(page).not.toContain(ESC);
  });

  it('does not put totals next to the verdict on the site index', () => {
    // statusTable composes shortStatus with caseTotals, so marking both
    // would render `**no baseline** +0 −0` — a count of a comparison that
    // never happened.
    const index =
      buildSite([noBaseline('all-rule-types')], [], null).get('index.md') ?? '';
    expect(index).toContain('**no baseline**');
    expect(index).not.toContain('**no baseline** <span');
  });

  it('lets an exit-code mismatch outrank it in the verdict', () => {
    // Both are true, and the run-level note still names the case — but the
    // verdict cell has room for one thing, and the exit mismatch is the half
    // that fails the run.
    const result = noBaseline('all-rule-types');
    result.exitMismatch = { expected: 1, actual: 7 };
    const index = buildSite([result], [], null).get('index.md') ?? '';
    const row =
      index.split('\n').find((line) => line.includes('all-rule-types.html')) ??
      '';
    expect(row).toContain('exit 7, expected 1');
    expect(row).not.toContain('no baseline');
  });

  it('marks a json case, whose crash shows up as an added/removed pair', () => {
    // runCase keys stdout by content, so a silent reference yields
    // stdout.txt while the current run yields stdout.json — `added`/`removed`
    // rather than `changed`, which statusOf would otherwise call a rename.
    const result = {
      ...noBaseline('all-rule-types-json', '{"summary":{}}\n'),
      changed: [],
      added: ['stdout.json'],
      removed: ['stdout.txt'],
    };
    const index = buildSite([result], [], null).get('index.md') ?? '';
    expect(index).toContain('**no baseline**');
    expect(index).not.toContain('+stdout.json');
  });
});

/**
 * The report never used to say which commit it compared against. Since the
 * pull-request job only restores the shared reference cache and never writes
 * one (#178), this line is also the only place a cache miss is visible to
 * anyone not reading the raw job log.
 */
describe('reference provenance', () => {
  const results = [caseResult(fixtureCase({ name: 'alpha' }))];
  const sha = 'dd78b0600bccbcf0b1344519f4bb91e52e401c0d';

  afterEach(() => {
    recordReference(null);
  });

  it('names the commit and says it was reused', () => {
    recordReference({
      sha,
      cli: '/tmp/cli.mjs',
      root: '/tmp',
      reused: true,
      ref: 'main',
    });
    expect(buildComment(results, [])).toContain(
      'Reference: `dd78b06` (`main`) — reused from cache',
    );
  });

  it('says so loudly when the reference had to be built', () => {
    recordReference({
      sha,
      cli: '/tmp/cli.mjs',
      root: '/tmp',
      reused: false,
      ref: 'main',
    });
    const index = buildSite(results, [], null).get('index.md') ?? '';
    expect(index).toContain('built from source');
  });

  it('says nothing at all when no reference was recorded', () => {
    expect(buildComment(results, [])).not.toContain('Reference:');
  });
});

describe('runBaseline', () => {
  const fixture: FixtureCase = {
    name: 'brand-new',
    proves: 'a case that only exists on this branch',
    cwd: 'repos/does-not-exist-on-main',
    args: ['comply'],
    expectExit: 1,
  };

  // A case added by this branch has no counterpart in the reference
  // checkout, so there is nothing on the target branch that could have run
  // it. That is a real missing baseline — unlike a case the target branch
  // has, which now runs against its own config and produces one.
  it('reports no baseline for a case the reference checkout does not have', async () => {
    const baseline = await runBaseline(
      fixture,
      null,
      { sha: 'abc1234def', cli: 'unused', root: '/nope', reused: true },
      resolve('/nope/fixtures'),
    );

    expect(baseline.raw.stdout).toBe('');
    expect(baseline.artifacts).toEqual({});
    expect(baseline.raw.stderr).toContain('does not exist at abc1234');
    expect(baseline.raw.stderr).toContain('new in this branch');
  });

  it('feeds hasNoBaseline, so the existing reporting picks it up', async () => {
    const baseline = await runBaseline(
      fixture,
      null,
      { sha: 'abc1234def', cli: 'unused', root: '/nope', reused: true },
      resolve('/nope/fixtures'),
    );

    const result = {
      fixture,
      artifacts: {},
      raw: { stdout: 'this branch printed a table', stderr: '' },
      reference: { status: baseline.status, raw: baseline.raw },
      changed: [],
      added: [],
      removed: [],
      fileDiffs: [],
      diff: '',
    } as CaseResult;

    expect(hasNoBaseline(result)).toBe(true);
  });
});

describe('config changes between the two sides', () => {
  let root: string;

  /** Writes a config into the stand-in target checkout. */
  function targetConfig(path: string, source: string): void {
    const file = join(root, 'fixtures', path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, source);
  }

  async function report(fixture: FixtureCase) {
    recordReference({
      sha: 'abc1234def',
      cli: 'unused',
      root,
      reused: true,
      ref: 'main',
    });
    await resolveConfigs([fixture]);
    await resolveConfigs([fixture], root);
    const changed = caseResult(fixture, {}, '-a\n+b');
    return {
      page:
        buildSite([caseResult(fixture)], [], null).get(`${fixture.name}.md`) ??
        '',
      index: buildSite([caseResult(fixture)], [], null).get('index.md') ?? '',
      comment: buildComment([changed], []),
    };
  }

  const pooled = fixtureCase({ name: 'pooled', cwd: 'repos/versus-pooled' });
  const pooledUrl = pathToFileURL(
    resolve('fixtures/repos/versus-pooled/hermex.config.ts'),
  ).href;
  const bare = fixtureCase({ name: 'bare', cwd: 'repos/lockfile-npm' });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'hermex-target-'));
  });

  afterEach(() => {
    recordReference(null);
    rmSync(root, { recursive: true, force: true });
  });

  it('diffs the two configs when they differ', async () => {
    targetConfig(
      'repos/versus-pooled/hermex.config.ts',
      `import current from '${pooledUrl}';\nexport default { ...current, onlyOnTarget: true };`,
    );
    const { page, comment } = await report(pooled);
    expect(page).toContain('--- target/config.json');
    expect(page).toContain('-  "onlyOnTarget": true');
    expect(page).toContain('<summary>Full config</summary>');
    expect(comment).toContain('· config changed |');
  });

  it('does not count a config change alone as a changed case', async () => {
    targetConfig(
      'repos/versus-pooled/hermex.config.ts',
      'export default { onlyOnTarget: true };',
    );
    const { index } = await report(pooled);
    expect(index).toContain('1 cases · 0 changed');
  });

  it('inlines the one config when both sides resolve to the same value', async () => {
    targetConfig(
      'repos/versus-pooled/hermex.config.ts',
      `// Written differently, same value.\nexport { default } from '${pooledUrl}';`,
    );
    const { page, comment } = await report(pooled);
    expect(page).toContain('resolved, as the loader sees it\n\n```json');
    expect(page).not.toContain('Config changed');
    expect(comment).not.toContain('config changed');
  });

  it('says a case is new rather than showing its config as added', async () => {
    const { page } = await report(pooled);
    expect(page).toContain('This case is new in this branch');
    expect(page).not.toContain('target/config.json');
  });

  it('reports a config the target branch does not load', async () => {
    mkdirSync(join(root, 'fixtures', pooled.cwd), { recursive: true });
    const { page, comment } = await report(pooled);
    expect(page).toContain('loads no config and runs on schema defaults');
    expect(comment).toContain('config changed');
  });

  it('reports a config only the target branch loads', async () => {
    targetConfig(
      'repos/lockfile-npm/hermex.config.ts',
      'export default { onlyOnTarget: true };',
    );
    const { page } = await report(bare);
    expect(page).toContain('On the target branch this case loads');
    expect(page).toContain('"onlyOnTarget": true');
  });

  it('reports a named config file the target branch does not have', async () => {
    mkdirSync(join(root, 'fixtures'));
    const { page } = await report(
      fixtureCase({
        name: 'named',
        args: ['scan', '--config', 'configs/minimal.config.ts'],
      }),
    );
    expect(page).toContain(
      '`fixtures/configs/minimal.config.ts` does not exist on the target branch',
    );
  });

  it('says so when the target config cannot be read', async () => {
    targetConfig(
      'repos/versus-pooled/hermex.config.ts',
      "throw new Error('unreadable');",
    );
    const { page, comment } = await report(pooled);
    expect(page).toContain("so the two can't be compared");
    expect(comment).not.toContain('config changed');
  });
});
