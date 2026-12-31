# hermex

oxc-based AST parser for analyzing code and React component usage patterns across entire codebases

## Quick Start

```bash
# No installation required - use npx (scans current directory)
npx hermex scan
```

hermex is fully config-driven — see [docs/examples.md](docs/examples.md) for
`hermex.config.ts` options (file targeting, rules, output control). There
are no CLI flags for scan behavior; `scan`/`comply` only take `--config`,
`--format`, and `--no-color` (see [CLI Usage](#cli-usage) below).

## Requirements

- Node.js 24.11.1+

## Key Features

- **Fast oxc-based Parsing**: Static analysis using [oxc](https://oxc.rs/)'s Rust-based parser
- **Usage Counts**: Every render, call and other use of each package, with the
  components and the number of files behind them
- **Version Tracking**: Components reported with exact package versions from lockfiles
- **Multi-Lockfile Support**: Parses package-lock.json, yarn.lock, and pnpm-lock.yaml
- **Flexible Output**: Table and chart visualization formats
- **Plugins**: Fold another tool's findings — a linter, a size budget — into one verdict.
  hermex orchestrates, it never reimplements. See [Plugins](./docs/plugins.md)
- **Zero Configuration**: Works out of the box with sensible defaults

## Installation

```bash
# Global installation
npm install -g hermex

# Or with pnpm
pnpm add -g hermex

# Or with yarn
yarn global add hermex
```

## CLI Usage

### Main CLI

```bash
Usage: hermex [options] [command]

Analyze React component usage patterns in your codebase

Options:
  -V, --version             output the version number
  -h, --help                display help for command

Commands:
  scan [options]             Scan and analyze local files
  comply [options]           Check compliance with hermex.config.ts rules and
                              outdated-package policy (exits non-zero if not
                              compliant)
  help [command]              display help for command
```

Both `scan` and `comply` share the same options:

| Option | Description |
|---|---|
| `--config <path>` | Path to a hermex config file, overriding CWD discovery |
| `--format <human\|json>` | Overrides `output.format` from the config file |
| `--from <report>` | Read a saved `--format json` report instead of the repo, and check the registry rules again. See [Reusing a scan](docs/examples.md#reusing-a-scan-when-the-commit-hasnt-changed) |
| `--no-color` | Disable colored output (see also the `NO_COLOR` env var) |

All scan behavior — which files to include/exclude, which output sections
to show, compliance rules, outdated-package thresholds — is controlled by
`hermex.config.ts`, not CLI flags. See
[docs/examples.md](docs/examples.md) for the full config reference.

### Comply Command

`scan` is informational and always exits `0`. Use `comply` to gate CI — it
runs the same pipeline, reports every violation, then exits `0` (compliant),
`1` (not compliant), or `2` (couldn't verify: something it needed to read, such
as a file, the lockfile or the registry, failed). `comply` additionally
supports `--summary-file <path>` (with `--summary-title <title>`,
`--no-summary-title` and `--no-summary-verdict`) to write a CI-friendly
markdown summary suitable for a GitHub Actions job summary or PR comment. See [docs/examples.md](docs/examples.md#compliance-checking) for
details and a full CI usage example.

## Configuration

### Environment variables

- `HERMEX_REGISTRY_AUTH_TOKEN` — auth token used when querying the npm registry
  for the registry-backed rules. Used as a fallback when
  `registry.authToken` is not set in the config file.

> **Tip**: Instead of storing `authToken` in your config file, set the
> `HERMEX_REGISTRY_AUTH_TOKEN` environment variable. The config field takes
> precedence if both are set.

### Custom npm registry

Release age and deprecation lookups query `https://registry.npmjs.org` by
default. To use an npm-compatible mirror or proxy (Artifactory, Verdaccio,
Nexus), set `registry.url`. hermex does not read `NPM_CONFIG_REGISTRY`
on its own; since the config is TypeScript, pass it through yourself:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  registry: {
    url: process.env.NPM_CONFIG_REGISTRY ?? 'https://registry.npmjs.org',
  },
} satisfies HermexConfigInput;
```

### Registry cache

Registry responses are kept in `~/.hermex/cache/npm` for an hour. After that,
hermex asks the registry whether the package changed, and a registry that
supports ETags, as npm does, only sends it again if it did. To share the cache
between CI jobs, keep that folder.

Each registry URL has its own entries, and so does each token. An entry fetched
with a token is only used with the same token, and only your user can read it. A
token that is new in every job, such as a short-lived CI token, therefore starts
with an empty cache. The token itself is never written to disk.

Change the hour with `registry.cacheTtlMs`, or turn the cache off with
`registry.cacheDisabled: true`, for example if private package data may not be
stored on the machine.

## Example Output

Running a basic scan (uses default pattern `**/*.{tsx,jsx,ts,js}`):

```bash
⚛️ Components

  No external components found

📊 Summary

┌─────────────────────┬───────┐
│ Metric              │ Count │
├─────────────────────┼───────┤
│ Files Analyzed      │ 46    │
│ External Packages   │ 0     │
│ External Components │ 0     │
│ Total Usages        │ 0     │
└─────────────────────┴───────┘
```

## Use Cases

1. **Dependency Audits** - Understand library usage before migrations
2. **Version Tracking** - Know exactly which component versions are in use
3. **Migration Planning** - Identify components that need updating when migrating UI libraries
4. **Component Analytics** - Track most-used components and usage patterns
5. **Team Insights** - Understand how your team uses component libraries
6. **Documentation** - Generate usage reports for component library documentation

## Documentation

- **[Examples](./docs/examples.md)** - Comprehensive examples and command usage
- **[Migrating to v3](./docs/migrating-to-v3.md)** - What to change when upgrading from 2.x
- **[Plugins](./docs/plugins.md)** - Run another tool as part of a hermex run, including an oxlint recipe

## Tech Stack

- **Runtime**: Node.js 24.11.1+
- **Parser**: [oxc-parser](https://oxc.rs/)
- **CLI**: [Commander.js](https://github.com/tj/commander.js)
- **Build**: [tsdown](https://tsdown.dev/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Formatter**: [oxfmt](https://oxc-project.github.io/)
- **Linter**: [oxlint](https://oxc-project.github.io/)
- **Tests**: [Vitest](https://vitest.dev/)

## Contributing

Contributions are welcome! Please read our [Contributing Guide](./CONTRIBUTING.md) for details.

## License

MIT License - see [LICENSE.md](./LICENSE.md)

## Links

- [GitHub Repository](https://github.com/Gallevy/hermex.git)
- [npm Package](https://www.npmjs.com/package/hermex)
- [Report Issues](https://github.com/Gallevy/hermex.git/issues)
