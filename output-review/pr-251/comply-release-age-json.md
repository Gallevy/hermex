---
layout: default
title: "comply-release-age-json — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-release-age-json`

_unchanged_

**Asserts** — The machine-readable shape of hermex's most consequential rule, against the same recorded registry as comply-release-age — which until #189 no case pinned at all, since the only JSON case that reached this rule (comply-all-rule-types-json) covers a single package on a single path. Here the whole surface is visible at once: `packages[].releases` as policy-free facts (every resolved copy, what was published after each summarized per bump tier since #216, `latest`) and `ruleViolations[]` as the verdict (`overdueTier`, `daysOverdue`, `measuredVersion`, `target`, `targetClearsBreach`, `scope`). Between them these packages cover an overdue package with no in-window target (#26), one with a real cross-tier target (#57), one merely coming due, one at an 'off' entry that carries full facts and no violation, and a version conflict whose nested copy is overdue but out of scope. The split is the thing to read: identical `releases` would be produced under any thresholds, and every threshold-derived answer sits on the violation instead.

**Ran** `hermex comply --format json --config configs/release-age.config.ts` in `fixtures/` → exit 1, as asserted

**Config** [`fixtures/configs/release-age.config.ts`](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/configs/release-age.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/README.md)) · **Case** [`comply-release-age-json`](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/cases/comply-release-age-json.md))

**Registry** offline, served from `fixtures/registry/timelines.ts` — no network

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-release-age-json`</sub>

## Config

[`fixtures/configs/release-age.config.ts`](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/configs/release-age.config.ts) — resolved, as the loader sees it

```json
{
  "excludes": [
    "**/node_modules/**",
    "**/dist/**",
    "**/build/**",
    "cases.ts",
    "configs/**",
    "registry/**",
    "repos/**"
  ],
  "versus": [
    {
      "name": "Design System Migration",
      "packages": [
        "@design-system/foundation",
        "@new-system/arc"
      ]
    },
    {
      "name": "Utility Library Migration",
      "packages": [
        "lodash",
        "es-toolkit"
      ]
    }
  ],
  "rules": {
    "no-files": [
      {
        "severity": "error",
        "patterns": [
          "jest.config.*",
          ".babelrc"
        ],
        "message": "Use vitest + Vite"
      }
    ],
    "no-packages": [
      {
        "severity": "error",
        "patterns": [
          "moment"
        ],
        "message": "Use date-fns or dayjs"
      }
    ],
    "require-files": [
      {
        "severity": "error",
        "patterns": [
          ".nvmrc"
        ]
      },
      {
        "severity": "warn",
        "patterns": [
          ".editorconfig"
        ]
      }
    ],
    "require-packages": [
      {
        "severity": "error",
        "patterns": [
          "typescript"
        ],
        "message": "TypeScript is required"
      }
    ],
    "require-scripts": [
      {
        "severity": "error",
        "patterns": [
          "build",
          "test"
        ],
        "message": "Required npm scripts"
      }
    ],
    "require-package-fields": [
      {
        "severity": "warn",
        "patterns": [
          "engines",
          "license"
        ]
      }
    ],
    "require-engine-version": {
      "severity": "warn",
      "range": ">=20",
      "message": "Minimum Node 20 required"
    },
    "no-outdated-packages": [
      {
        "severity": "error",
        "patterns": [
          "moment",
          "react-dom"
        ]
      }
    ]
  },
  "output": {
    "details": false,
    "patterns": false
  },
  "releaseAge": {
    "cacheDisabled": true
  }
}
```

## Counted uses

The target branch has no list of its counted uses, so only this branch's are shown.

Every use this branch counts:

<details markdown="1"><summary><code>unknown</code>, render: 32</summary>

| Where | Code |
| --- | --- |
| [aliasing/01-plain.tsx:4](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/aliasing/01-plain.tsx#L4) | <code>return &#60;Card&#62;a&#60;/Card&#62;;</code> |
| [aliasing/02-alias.tsx:4](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/aliasing/02-alias.tsx#L4) | <code>return &#60;PulseCard&#62;b&#60;/PulseCard&#62;;</code> |
| [aliasing/03-alias-again.tsx:4](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/aliasing/03-alias-again.tsx#L4) | <code>return &#60;UiCard&#62;c&#60;/UiCard&#62;;</code> |
| [aliasing/04-plain-again.tsx:4](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/aliasing/04-plain-again.tsx#L4) | <code>return &#60;Card&#62;d&#60;/Card&#62;;</code> |
| [patterns/02-variable-assignment.tsx:52](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/02-variable-assignment.tsx#L52) | <code>&#60;PrimaryButton variant="primary"&#62;Primary Action&#60;/PrimaryButton&#62;</code> |
| [patterns/02-variable-assignment.tsx:53](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/02-variable-assignment.tsx#L53) | <code>&#60;UserInput placeholder="Enter username" /&#62;</code> |
| [patterns/02-variable-assignment.tsx:54](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/02-variable-assignment.tsx#L54) | <code>&#60;InfoCard title="Information"&#62;</code> |
| [patterns/05-namespace-imports.tsx:30](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L30) | <code>&#60;Foundation.Button variant="primary"&#62;</code> |
| [patterns/05-namespace-imports.tsx:34](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L34) | <code>&#60;Foundation.Input placeholder="Namespace Input" /&#62;</code> |
| [patterns/05-namespace-imports.tsx:36](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L36) | <code>&#60;Foundation.Card title="Namespace Card"&#62;</code> |
| [patterns/05-namespace-imports.tsx:37](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L37) | <code>&#60;Foundation.Typography&#62;</code> |
| [patterns/05-namespace-imports.tsx:54](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L54) | <code>&#60;Card title="Destructured Card"&#62;</code> |
| [patterns/05-namespace-imports.tsx:55](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L55) | <code>&#60;Typography&#62;Components destructured from namespace&#60;/Typography&#62;</code> |
| [patterns/05-namespace-imports.tsx:62](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L62) | <code>&#60;FoundationComponents.Button variant="primary"&#62;</code> |
| [patterns/05-namespace-imports.tsx:66](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L66) | <code>&#60;Foundation.Button variant="secondary"&#62;</code> |
| [patterns/05-namespace-imports.tsx:126](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L126) | <code>&#60;Foundation.Card title="Outer Card"&#62;</code> |
| [patterns/05-namespace-imports.tsx:127](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L127) | <code>&#60;Foundation.Typography variant="h3"&#62;</code> |
| [patterns/05-namespace-imports.tsx:130](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L130) | <code>&#60;Foundation.Button onClick=&#123;() =&#62; alert('Nested click')&#125;&#62;</code> |
| [patterns/05-namespace-imports.tsx:133](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/05-namespace-imports.tsx#L133) | <code>&#60;Foundation.Input placeholder="Nested input" /&#62;</code> |
| [patterns/06-common-patterns.tsx:77](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L77) | <code>&#60;SaveButton onClick=&#123;() =&#62; console.log('Saved!')&#125;&#62;</code> |
| [patterns/06-common-patterns.tsx:81](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L81) | <code>&#60;UserCard title="Dynamic Card"&#62;</code> |
| [patterns/06-common-patterns.tsx:101](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L101) | <code>&#60;Foundation.Button variant="secondary"&#62;</code> |
| [patterns/06-common-patterns.tsx:105](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L105) | <code>&#60;Foundation.Card title="Namespace Card"&#62;</code> |
| [patterns/06-common-patterns.tsx:106](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L106) | <code>&#60;Foundation.Typography&#62;</code> |
| [patterns/06-common-patterns.tsx:112](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L112) | <code>&#60;Foundation.Input placeholder="Namespace input" /&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:83](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L83) | <code>&#60;MyButton&#62;Assigned Button&#60;/MyButton&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:84](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L84) | <code>&#60;MyInput placeholder="Assigned Input" /&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:409](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L409) | <code>&#60;Foundation.Button&#62;Namespace Button&#60;/Foundation.Button&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:410](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L410) | <code>&#60;Foundation.Input placeholder="Namespace Input" /&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:411](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L411) | <code>&#60;Foundation.Card title="Namespace Card"&#62;</code> |
| [versus/01-collision-classic-button.tsx:8](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/versus/01-collision-classic-button.tsx#L8) | <code>return &#60;Button&#62;classic&#60;/Button&#62;;</code> |
| [versus/02-collision-pulse-button.tsx:6](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/versus/02-collision-pulse-button.tsx#L6) | <code>return &#60;Button&#62;pulse&#60;/Button&#62;;</code> |

</details>

<details markdown="1"><summary><code>local</code>, render: 1</summary>

| Where | Code |
| --- | --- |
| [declarations/consumer.tsx:3](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/declarations/consumer.tsx#L3) | <code>export const Example = () =&#62; &#60;Doc /&#62;;</code> |

</details>

<details markdown="1"><summary><code>@design-system/foundation</code>, render: 96</summary>

| Where | Code |
| --- | --- |
| [patterns/01-direct-usage.tsx:21](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L21) | <code>&#60;Button&#62;Click me&#60;/Button&#62;</code> |
| [patterns/01-direct-usage.tsx:24](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L24) | <code>&#60;Button variant="primary" size="large"&#62;</code> |
| [patterns/01-direct-usage.tsx:29](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L29) | <code>&#60;Button variant="secondary" onClick=&#123;() =&#62; console.log("clicked")&#125;&#62;</code> |
| [patterns/01-direct-usage.tsx:34](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L34) | <code>&#60;Input placeholder="Enter text" /&#62;</code> |
| [patterns/01-direct-usage.tsx:35](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L35) | <code>&#60;Input type="email" placeholder="Email" required /&#62;</code> |
| [patterns/01-direct-usage.tsx:38](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L38) | <code>&#60;Input</code> |
| [patterns/01-direct-usage.tsx:47](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L47) | <code>&#60;Card title="User Profile" variant="elevated"&#62;</code> |
| [patterns/01-direct-usage.tsx:48](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L48) | <code>&#60;Typography&#62;Welcome to your profile&#60;/Typography&#62;</code> |
| [patterns/01-direct-usage.tsx:49](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L49) | <code>&#60;Button&#62;Edit Profile&#60;/Button&#62;</code> |
| [patterns/01-direct-usage.tsx:53](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L53) | <code>&#60;Card title="Dashboard"&#62;</code> |
| [patterns/01-direct-usage.tsx:54](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L54) | <code>&#60;Typography variant="h2"&#62;Dashboard Title&#60;/Typography&#62;</code> |
| [patterns/01-direct-usage.tsx:56](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L56) | <code>&#60;Button variant="primary"&#62;Action 1&#60;/Button&#62;</code> |
| [patterns/01-direct-usage.tsx:57](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L57) | <code>&#60;Button variant="secondary"&#62;Action 2&#60;/Button&#62;</code> |
| [patterns/01-direct-usage.tsx:59](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L59) | <code>&#60;Input placeholder="Search..." /&#62;</code> |
| [patterns/01-direct-usage.tsx:63](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L63) | <code>&#60;Button &#123;...&#123; variant: "primary", size: "large" &#125;&#125;&#62;</code> |
| [patterns/01-direct-usage.tsx:68](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/01-direct-usage.tsx#L68) | <code>&#60;Button</code> |
| [patterns/03-object-mapping.tsx:213](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/03-object-mapping.tsx#L213) | <code>&#60;Button variant="primary"&#62;Function Rendered Button&#60;/Button&#62;</code> |
| [patterns/03-object-mapping.tsx:215](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/03-object-mapping.tsx#L215) | <code>renderInput: () =&#62; &#60;Input placeholder="Function Rendered Input" /&#62;,</code> |
| [patterns/03-object-mapping.tsx:217](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/03-object-mapping.tsx#L217) | <code>&#60;Card title="Function Rendered"&#62;</code> |
| [patterns/04-lazy-loading.tsx:80](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L80) | <code>&#60;Button onClick=&#123;() =&#62; setShowLazy(!showLazy)&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:85](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L85) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading components...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:97](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L97) | <code>&#60;Button onClick=&#123;() =&#62; setShowModal(!showModal)&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:104](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L104) | <code>&#60;Typography&#62;This is a lazily loaded modal&#60;/Typography&#62;</code> |
| [patterns/04-lazy-loading.tsx:105](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L105) | <code>&#60;Button onClick=&#123;() =&#62; setShowModal(false)&#125;&#62;Close&#60;/Button&#62;</code> |
| [patterns/04-lazy-loading.tsx:114](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L114) | <code>&#60;Button onClick=&#123;() =&#62; setShowConditional(!showConditional)&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:120](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L120) | <code>fallback=&#123;&#60;Typography&#62;Loading conditional component...&#60;/Typography&#62;&#125;</code> |
| [patterns/04-lazy-loading.tsx:140](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L140) | <code>&#60;Button onClick=&#123;() =&#62; loadDynamicComponent(lazyType)&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:145](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L145) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:154](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L154) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading with retry...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:165](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L165) | <code>fallback=&#123;&#60;Typography&#62;Loading multiple components...&#60;/Typography&#62;&#125;</code> |
| [patterns/04-lazy-loading.tsx:178](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L178) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading outer...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:180](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L180) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading inner...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/06-common-patterns.tsx:41](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L41) | <code>&#60;Button&#62;Click Me&#60;/Button&#62;</code> |
| [patterns/06-common-patterns.tsx:42](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L42) | <code>&#60;Button variant="primary" size="large"&#62;</code> |
| [patterns/06-common-patterns.tsx:47](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L47) | <code>&#60;Input placeholder="Enter your name" /&#62;</code> |
| [patterns/06-common-patterns.tsx:48](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L48) | <code>&#60;Input type="email" placeholder="Email" /&#62;</code> |
| [patterns/06-common-patterns.tsx:51](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L51) | <code>&#60;Card title="User Profile"&#62;</code> |
| [patterns/06-common-patterns.tsx:52](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L52) | <code>&#60;Text&#62;Welcome to your profile&#60;/Text&#62;</code> |
| [patterns/06-common-patterns.tsx:53](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L53) | <code>&#60;Button&#62;Edit Profile&#60;/Button&#62;</code> |
| [patterns/06-common-patterns.tsx:57](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L57) | <code>&#60;Text variant="heading"&#62;This is aliased Typography&#60;/Text&#62;</code> |
| [patterns/06-common-patterns.tsx:58](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L58) | <code>&#60;UIIcon name="home" size=&#123;24&#125; /&#62;</code> |
| [patterns/06-common-patterns.tsx:86](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L86) | <code>&#60;Button onClick=&#123;() =&#62; setIsEditing(!isEditing)&#125;&#62;</code> |
| [patterns/06-common-patterns.tsx:179](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L179) | <code>&#60;Button onClick=&#123;() =&#62; setMode(mode === 'view' ? 'edit' : 'view')&#125;&#62;</code> |
| [patterns/06-common-patterns.tsx:183](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L183) | <code>&#60;Button</code> |
| [patterns/06-common-patterns.tsx:195](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L195) | <code>&#123;mode === 'edit' &#38;&#38; &#60;Button&#62;Save&#60;/Button&#62;&#125;</code> |
| [patterns/06-common-patterns.tsx:196](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L196) | <code>&#123;mode === 'view' &#38;&#38; &#60;Button&#62;Edit&#60;/Button&#62;&#125;</code> |
| [patterns/06-common-patterns.tsx:214](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L214) | <code>&#60;Button onClick=&#123;() =&#62; setShowChart(!showChart)&#125;&#62;</code> |
| [patterns/06-common-patterns.tsx:219](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L219) | <code>&#60;Card title="Analytics"&#62;</code> |
| [patterns/06-common-patterns.tsx:220](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L220) | <code>&#60;Suspense fallback=&#123;&#60;Text&#62;Loading chart...&#60;/Text&#62;&#125;&#62;</code> |
| [patterns/06-common-patterns.tsx:254](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L254) | <code>&#60;Button key=&#123;index&#125;&#62;&#123;label&#125;&#60;/Button&#62;</code> |
| [patterns/06-common-patterns.tsx:261](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L261) | <code>&#60;Input key=&#123;index&#125; &#123;...inputProps&#125; /&#62;</code> |
| [patterns/06-common-patterns.tsx:282](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L282) | <code>&#60;Input placeholder=&#123;label&#125; /&#62;</code> |
| [patterns/06-common-patterns.tsx:284](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L284) | <code>&#60;Button&#62;&#123;label&#125;&#60;/Button&#62;</code> |
| [patterns/06-common-patterns.tsx:292](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L292) | <code>&#60;Card title="User Form"&#62;</code> |
| [patterns/06-common-patterns.tsx:322](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L322) | <code>&#60;Text variant="subtitle"&#62;Select a pattern to explore:&#60;/Text&#62;</code> |
| [patterns/06-common-patterns.tsx:325](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L325) | <code>&#60;Button</code> |
| [patterns/06-common-patterns.tsx:355](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L355) | <code>&#60;Card&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:30](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L30) | <code>&#60;Button&#62;Click me&#60;/Button&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:33](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L33) | <code>&#60;Button</code> |
| [patterns/07-comprehensive-usage.tsx:42](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L42) | <code>&#60;Input placeholder="Enter text" /&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:45](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L45) | <code>&#60;Card title="My Card" variant="elevated"&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:46](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L46) | <code>&#60;Typography&#62;Content inside card&#60;/Typography&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:188](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L188) | <code>&#60;Card title="HOC Wrapper"&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:199](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L199) | <code>const renderButton = (text: string) =&#62; &#60;Button&#62;&#123;text&#125;&#60;/Button&#62;;</code> |
| [patterns/07-comprehensive-usage.tsx:201](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L201) | <code>&#60;Input placeholder=&#123;placeholder&#125; /&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:251](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L251) | <code>&#62;((props, ref) =&#62; &#60;Button ref=&#123;ref&#125; &#123;...props&#125; /&#62;);</code> |
| [patterns/07-comprehensive-usage.tsx:256](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L256) | <code>&#62;((props, ref) =&#62; &#60;Input ref=&#123;ref&#125; &#123;...props&#125; /&#62;);</code> |
| [patterns/07-comprehensive-usage.tsx:307](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L307) | <code>&#123;condition &#38;&#38; &#60;Button&#62;Conditional Button&#60;/Button&#62;&#125;</code> |
| [patterns/07-comprehensive-usage.tsx:309](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L309) | <code>&#60;Button&#62;Ternary Button&#60;/Button&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:311](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L311) | <code>&#60;Input placeholder="Ternary Input" /&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:338](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L338) | <code>&#60;Button key=&#123;index&#125;&#62;&#123;text&#125;&#60;/Button&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:342](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L342) | <code>&#60;Input key=&#123;index&#125; placeholder=&#123;placeholder&#125; /&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:363](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L363) | <code>&#60;Modal&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:364](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L364) | <code>&#60;Button&#62;Portal Button&#60;/Button&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:365](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L365) | <code>&#60;Input placeholder="Portal Input" /&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:425](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L425) | <code>&#60;AliasedButton&#62;Aliased Button&#60;/AliasedButton&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:426](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L426) | <code>&#60;AliasedInput placeholder="Aliased Input" /&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:529](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L529) | <code>&#60;Card title=&#123;title&#125;&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:530](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L530) | <code>&#60;Button variant=&#123;variant&#125;&#62;&#123;title&#125; Button&#60;/Button&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:32](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L32) | <code>&#60;CaseChild&#62;x&#60;/CaseChild&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:36](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L36) | <code>&#123;cond &#38;&#38; &#60;CaseCond&#62;x&#60;/CaseCond&#62;&#125;</code> |
| [patterns/09-jsx-in-attributes.tsx:40](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L40) | <code>&#60;CaseMap key=&#123;i&#125; /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:45](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L45) | <code>const el = &#60;CaseVar /&#62;;</code> |
| [patterns/09-jsx-in-attributes.tsx:51](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L51) | <code>return &#60;CaseReturn&#62;x&#60;/CaseReturn&#62;;</code> |
| [patterns/09-jsx-in-attributes.tsx:55](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L55) | <code>&#60;Child subtitle=&#123;&#60;CaseAttr&#62;x&#60;/CaseAttr&#62;&#125; /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:55](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L55) | <code>&#60;Child subtitle=&#123;&#60;CaseAttr&#62;x&#60;/CaseAttr&#62;&#125; /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:58](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L58) | <code>&#60;Child subtitle=&#123;&#60;CaseAttrSelfClosing /&#62;&#125; /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:58](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L58) | <code>&#60;Child subtitle=&#123;&#60;CaseAttrSelfClosing /&#62;&#125; /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:61](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L61) | <code>&#60;Child subtitle=&#123;cond &#38;&#38; &#60;CaseAttrCond /&#62;&#125; /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:61](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L61) | <code>&#60;Child subtitle=&#123;cond &#38;&#38; &#60;CaseAttrCond /&#62;&#125; /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:64](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L64) | <code>&#60;div title=&#123;&#60;CaseAttrHost /&#62;&#125;&#62;x&#60;/div&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:67](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L67) | <code>&#60;Child</code> |
| [patterns/09-jsx-in-attributes.tsx:70](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L70) | <code>&#60;CaseAttrFragment /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:77](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L77) | <code>&#60;CaseBoth /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:78](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L78) | <code>&#60;Child subtitle=&#123;&#60;CaseBoth /&#62;&#125; /&#62;</code> |
| [patterns/09-jsx-in-attributes.tsx:78](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/09-jsx-in-attributes.tsx#L78) | <code>&#60;Child subtitle=&#123;&#60;CaseBoth /&#62;&#125; /&#62;</code> |

</details>

<details markdown="1"><summary><code>react</code>, render: 10</summary>

| Where | Code |
| --- | --- |
| [patterns/04-lazy-loading.tsx:85](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L85) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading components...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:102](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L102) | <code>&#60;Suspense fallback=&#123;&#60;div&#62;Loading modal...&#60;/div&#62;&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:119](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L119) | <code>&#60;Suspense</code> |
| [patterns/04-lazy-loading.tsx:145](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L145) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:154](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L154) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading with retry...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:164](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L164) | <code>&#60;Suspense</code> |
| [patterns/04-lazy-loading.tsx:178](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L178) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading outer...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/04-lazy-loading.tsx:180](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/04-lazy-loading.tsx#L180) | <code>&#60;Suspense fallback=&#123;&#60;Typography&#62;Loading inner...&#60;/Typography&#62;&#125;&#62;</code> |
| [patterns/06-common-patterns.tsx:220](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/06-common-patterns.tsx#L220) | <code>&#60;Suspense fallback=&#123;&#60;Text&#62;Loading chart...&#60;/Text&#62;&#125;&#62;</code> |
| [patterns/07-comprehensive-usage.tsx:172](https://github.com/Gallevy/hermex/blob/b228f30c3373adc0eefd452b11703521b2e2f3bb/fixtures/patterns/07-comprehensive-usage.tsx#L172) | <code>&#60;Suspense fallback=&#123;&#60;div&#62;Loading...&#60;/div&#62;&#125;&#62;</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.json</code></summary>

```json
{
  "version": "<version>",
  "summary": {
    "filesAnalyzed": 21,
    "totalImports": 86,
    "totalComponents": 35,
    "totalUsagePatterns": 291
  },
  "packages": [
    {
      "packageName": "@design-system/foundation",
      "version": "2.5.3",
      "rootVersion": "2.5.3",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 18,
      "usageCount": 96,
      "importingFileCount": 8,
      "percentage": 90.56603773584906,
      "hasVersionConflict": false,
      "allVersions": [
        "2.5.3"
      ]
    },
    {
      "packageName": "react",
      "version": "18.3.1",
      "rootVersion": "18.3.1",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 1,
      "usageCount": 10,
      "importingFileCount": 6,
      "percentage": 9.433962264150944,
      "hasVersionConflict": false,
      "allVersions": [
        "18.3.1"
      ],
      "releases": {
        "resolved": [
          {
            "version": "18.3.1",
            "isRoot": true,
            "tiers": {
              "major": {
                "count": 5,
                "oldest": {
                  "version": "19.0.0",
                  "releasedDaysAgo": 400
                },
                "newest": {
                  "version": "19.1.0",
                  "releasedDaysAgo": 10
                }
              }
            }
          }
        ],
        "latestVersion": "19.1.0",
        "latestReleasedDaysAgo": 10
      }
    },
    {
      "packageName": "react-dom",
      "version": "18.3.1",
      "rootVersion": "18.3.1",
      "declaredIn": [],
      "componentCount": 0,
      "usageCount": 0,
      "importingFileCount": 1,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": [
        "18.3.1"
      ],
      "releases": {
        "resolved": [
          {
            "version": "18.3.1",
            "isRoot": true,
            "tiers": {
              "patch": {
                "count": 1,
                "oldest": {
                  "version": "18.3.2",
                  "releasedDaysAgo": 10
                },
                "newest": {
                  "version": "18.3.2",
                  "releasedDaysAgo": 10
                }
              }
            }
          }
        ],
        "latestVersion": "18.3.2",
        "latestReleasedDaysAgo": 10
      }
    },
    {
      "packageName": "lodash",
      "version": "4.17.21",
      "rootVersion": "4.17.21",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 0,
      "usageCount": 0,
      "importingFileCount": 3,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": [
        "4.17.21"
      ]
    },
    {
      "packageName": "es-toolkit",
      "version": "1.39.10",
      "rootVersion": "1.39.10",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 0,
      "usageCount": 0,
      "importingFileCount": 1,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": [
        "1.39.10"
      ]
    },
    {
      "packageName": "eslint",
      "version": null,
      "rootVersion": null,
      "declaredIn": [
        "devDependencies"
      ],
      "componentCount": 0,
      "usageCount": 0,
      "importingFileCount": 0,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": []
    },
    {
      "packageName": "moment",
      "version": "2.29.4",
      "rootVersion": "2.29.4",
      "declaredIn": [
        "devDependencies"
      ],
      "componentCount": 0,
      "usageCount": 0,
      "importingFileCount": 0,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": [
        "2.29.4"
      ],
      "deprecated": "Moment is in maintenance mode — prefer date-fns or dayjs",
      "releases": {
        "resolved": [
          {
            "version": "2.29.4",
            "isRoot": true,
            "tiers": {
              "minor": {
                "count": 1,
                "oldest": {
                  "version": "2.30.1",
                  "releasedDaysAgo": 500
                },
                "newest": {
                  "version": "2.30.1",
                  "releasedDaysAgo": 500
                }
              }
            }
          }
        ],
        "latestVersion": "2.30.1",
        "latestReleasedDaysAgo": 500
      }
    }
  ],
  "components": [
    {
      "name": "Button",
      "source": "@design-system/foundation",
      "count": 36,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/03-object-mapping.tsx",
        "patterns/04-lazy-loading.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Input",
      "source": "@design-system/foundation",
      "count": 16,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/03-object-mapping.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Typography",
      "source": "@design-system/foundation",
      "count": 15,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/04-lazy-loading.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Card",
      "source": "@design-system/foundation",
      "count": 10,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/03-object-mapping.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Suspense",
      "source": "react",
      "count": 10,
      "files": [
        "patterns/04-lazy-loading.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Card",
      "source": "unknown",
      "count": 5,
      "files": [
        "aliasing/01-plain.tsx",
        "aliasing/02-alias.tsx",
        "aliasing/03-alias-again.tsx",
        "aliasing/04-plain-again.tsx",
        "patterns/05-namespace-imports.tsx"
      ]
    },
    {
      "name": "Foundation.Button",
      "source": "unknown",
      "count": 5,
      "files": [
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Child",
      "source": "@design-system/foundation",
      "count": 5,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "Foundation.Input",
      "source": "unknown",
      "count": 4,
      "files": [
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Foundation.Card",
      "source": "unknown",
      "count": 4,
      "files": [
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Foundation.Typography",
      "source": "unknown",
      "count": 3,
      "files": [
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx"
      ]
    },
    {
      "name": "CaseBoth",
      "source": "@design-system/foundation",
      "count": 2,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "Button",
      "source": "unknown",
      "count": 2,
      "files": [
        "versus/01-collision-classic-button.tsx",
        "versus/02-collision-pulse-button.tsx"
      ]
    },
    {
      "name": "Doc",
      "source": "local",
      "count": 1,
      "files": [
        "declarations/consumer.tsx"
      ]
    },
    {
      "name": "PrimaryButton",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/02-variable-assignment.tsx"
      ]
    },
    {
      "name": "UserInput",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/02-variable-assignment.tsx"
      ]
    },
    {
      "name": "InfoCard",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/02-variable-assignment.tsx"
      ]
    },
    {
      "name": "Typography",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/05-namespace-imports.tsx"
      ]
    },
    {
      "name": "FoundationComponents.Button",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/05-namespace-imports.tsx"
      ]
    },
    {
      "name": "Icon",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/06-common-patterns.tsx"
      ]
    },
    {
      "name": "SaveButton",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/06-common-patterns.tsx"
      ]
    },
    {
      "name": "UserCard",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/06-common-patterns.tsx"
      ]
    },
    {
      "name": "MyButton",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
… 235 more line(s) — re-run locally for the full text.
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 7 packages
✔ Found 22 files
✔ Analysis complete! Analyzed 21/22 files

⚠ 1 file(s) failed to parse:
  broken/unparseable.tsx
      x Unexpected token
   ,-[broken/unparseable.tsx:1:25]
 1 | export const Broken = ( : : :;
   :                         ^
   `----


✔ Release age fetched (3 packages skipped — registry unreachable or not found)
```

</details>

{% endraw %}