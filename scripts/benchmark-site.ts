#!/usr/bin/env node
/**
 * Turns stored benchmark artifacts into pages. Measures nothing.
 *
 *   node scripts/benchmark-site.ts <dir>
 *     For every <dir>/versions/<label>/results.json, writes the version's page
 *     next to it, and <dir>/index.html, where a reader picks two versions to
 *     compare. That page loads the two artifacts, so serve <dir> over HTTP.
 *
 *   node scripts/benchmark-site.ts --compare <from>/results.json <to>/results.json <out>
 *     Compares two artifacts in one file: Markdown if <out> ends in .md,
 *     otherwise a self-contained HTML page.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';
import semver from 'semver';
import {
  describeMachine,
  escapeHtml,
  renderComparison,
  renderMarkdown,
  renderPage,
  renderVersion,
  type BenchmarkArtifact,
} from './benchmark-report.ts';

const readArtifact = (file: string): BenchmarkArtifact =>
  JSON.parse(readFileSync(file, 'utf8')) as BenchmarkArtifact;

const comparisonTitle = (from: string, to: string): string =>
  `hermex benchmark: ${from} vs ${to}`;

/** Runs in the browser, after the source of benchmark-report.ts. */
const PICKER = `
const from = document.getElementById('from');
const to = document.getElementById('to');
const report = document.getElementById('report');

const load = async (label) => {
  const response = await fetch('versions/' + encodeURIComponent(label) + '/results.json');
  if (!response.ok) throw new Error(label + ': HTTP ' + response.status);
  return response.json();
};

let latest = 0;
const show = async () => {
  const request = ++latest;
  try {
    const artifacts = await Promise.all([load(from.value), load(to.value)]);
    // A slower, older request must not replace the current choice.
    if (request !== latest) return;
    // Lines that the reader opened stay open for the next comparison.
    const open = [...report.querySelectorAll('details[open]')].map((d) => d.id);
    report.innerHTML = renderComparison(...artifacts);
    for (const id of open) document.getElementById(id)?.setAttribute('open', '');
  } catch (error) {
    if (request === latest) report.textContent = 'Could not load the results. ' + error.message;
  }
};

const choose = () => {
  try {
    history.replaceState(null, '', '?' + new URLSearchParams({ from: from.value, to: to.value }));
  } catch {
    // Not allowed in every embedding; only the shareable address is lost.
  }
  void show();
};

const query = new URLSearchParams(location.search);
for (const select of [from, to]) {
  const wanted = query.get(select.id);
  if ([...select.options].some((o) => o.value === wanted)) select.value = wanted;
  select.addEventListener('change', choose);
}
document.getElementById('swap').addEventListener('click', () => {
  [from.value, to.value] = [to.value, from.value];
  choose();
});
void show();
`;

const isRelease = (a: BenchmarkArtifact): boolean =>
  !a.install.label.includes('+');

const renderVersionList = (artifacts: BenchmarkArtifact[]): string =>
  `<div class="pane list" tabindex="0"><table>
<thead><tr><th scope="col">Version</th><th scope="col">Date</th><th scope="col">Machine</th><th scope="col">Benchmark script</th></tr></thead>
<tbody>${[...artifacts]
    .reverse()
    .map((a) => {
      const dir = `versions/${encodeURIComponent(a.install.label)}`;
      return `<tr><th scope="row"><a href="${dir}/index.html">${escapeHtml(a.install.label)}</a></th><td>${a.date.slice(0, 10)}</td><td>${escapeHtml(describeMachine(a))}</td><td title="${escapeHtml(a.generatorSha256)}">${escapeHtml(a.generatorSha256.slice(0, 12))}</td></tr>`;
    })
    .join('\n')}</tbody>
</table></div>`;

/** `artifacts` is oldest first, and the lists show the newest first. */
function renderIndex(artifacts: BenchmarkArtifact[]): string {
  const groups = [
    { title: 'Releases', of: artifacts.filter(isRelease) },
    {
      title: 'Unreleased commits',
      of: artifacts.filter((a) => !isRelease(a)),
    },
  ].filter((group) => group.of.length > 0);
  const options = (selected: BenchmarkArtifact | undefined) =>
    groups
      .map(
        ({ title, of }) =>
          `<optgroup label="${title}">${[...of]
            .reverse()
            .map(
              (a) =>
                `<option${a === selected ? ' selected' : ''}>${escapeHtml(a.install.label)}</option>`,
            )
            .join('')}</optgroup>`,
      )
      .join('');
  const renderer = stripTypeScriptTypes(
    readFileSync(new URL('./benchmark-report.ts', import.meta.url), 'utf8'),
  );

  return renderPage(
    'hermex benchmarks',
    `<div class="picker">
<label>Compare <select id="from">${options(artifacts[0])}</select></label>
<label>with <select id="to">${options(artifacts.at(-1))}</select></label>
<button id="swap" type="button">Swap</button>
</div>
<div id="report"><header><p>Loading the results.</p></header></div>
<section>
<h2>Stored benchmarks</h2>
<p>Every version that was measured and can be picked above.</p>
${groups.map(({ title, of }) => `<h3>${title}</h3>\n${renderVersionList(of)}`).join('\n')}
</section>
<script type="module">
${renderer}
${PICKER}
</script>`,
  );
}

function writeSite(dir: string): void {
  const versions = join(dir, 'versions');
  const artifacts = readdirSync(versions)
    .map((label) => readArtifact(join(versions, label, 'results.json')))
    // Oldest first. Builds of the same version are ordered by when they ran.
    .sort(
      (a, b) =>
        semver.compare(a.install.version, b.install.version) ||
        Number(!isRelease(a)) - Number(!isRelease(b)) ||
        a.date.localeCompare(b.date),
    );
  for (const artifact of artifacts) {
    const { label } = artifact.install;
    writeFileSync(
      join(versions, label, 'index.html'),
      renderPage(`hermex ${label} benchmark`, renderVersion(artifact)),
    );
  }
  writeFileSync(join(dir, 'index.html'), renderIndex(artifacts));
}

const args = process.argv.slice(2);
if (args[0] === '--compare' && args.length === 4) {
  const [from, to] = args.slice(1, 3).map(readArtifact);
  const out = args[3];
  writeFileSync(
    out,
    out.endsWith('.md')
      ? renderMarkdown(from, to)
      : renderPage(
          comparisonTitle(from.install.label, to.install.label),
          renderComparison(from, to),
        ),
  );
} else if (args.length === 1 && !args[0].startsWith('--')) {
  writeSite(args[0]);
} else {
  throw new Error(
    'Usage: benchmark-site.ts <dir> | --compare <from.json> <to.json> <out>',
  );
}
