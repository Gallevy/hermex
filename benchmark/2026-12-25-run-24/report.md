---
layout: default
title: Hermex benchmark 2026-12-25-run-24
---

# hermex benchmark: 3.0.0-beta.2 vs 3.0.0-beta.3 vs 3.0.0-beta.3+7e2546b

Node v26.15.1, linux-x64, 4 CPUs, 16 GB RAM. Medians; network runs hit registry.npmjs.org.

## Install

| Metric | 3.0.0-beta.2 | 3.0.0-beta.3 | 3.0.0-beta.3+7e2546b |
| --- | --- | --- | --- |
| Tarball | 143 KB | 151 KB | 59 KB |
| hermex unpacked | 549 KB | 567 KB | 215 KB |
| node_modules | 19.4 MB | 19.4 MB | 19.0 MB |
| Packages | 51 | 51 | 51 |
| Startup (--version) | 211 ms | 212 ms | 218 ms |

Largest packages:

- 3.0.0-beta.2: zod 6.1 MB, oxc-parser 3.2 MB, @oxc-parser/binding-linux-x64-gnu 2.9 MB, js-yaml 1.7 MB, glob 1.0 MB
- 3.0.0-beta.3: zod 6.1 MB, oxc-parser 3.2 MB, @oxc-parser/binding-linux-x64-gnu 2.9 MB, js-yaml 1.7 MB, glob 1.0 MB
- 3.0.0-beta.3+7e2546b: zod 6.1 MB, oxc-parser 3.2 MB, @oxc-parser/binding-linux-x64-gnu 2.9 MB, js-yaml 1.7 MB, glob 1.0 MB

## Repos

| Repo | Commit | Source files |
| --- | --- | --- |
| small: shadcn-ui/taxonomy | 298a885 | 129 |
| medium: excalidraw/excalidraw | 9743fa5 | 846 |
| large: supabase/supabase | 0ceff90 | 9,264 |

## No config (no registry calls)

| Repo | Time 3.0.0-beta.2 | Time 3.0.0-beta.3 | Time 3.0.0-beta.3+7e2546b | Memory 3.0.0-beta.2 | Memory 3.0.0-beta.3 | Memory 3.0.0-beta.3+7e2546b |
| --- | --- | --- | --- | --- | --- | --- |
| small | 0.38 s | 0.39 s | 0.40 s | 107 MB | 107 MB | 107 MB |
| medium | 0.82 s | 0.92 s | 0.90 s | 166 MB | 177 MB | 171 MB |
| large | 3.10 s | 3.39 s | 3.30 s | 516 MB | 507 MB | 507 MB |

## Release age, typical config

| Repo | Time 3.0.0-beta.2 | Time 3.0.0-beta.3 | Time 3.0.0-beta.3+7e2546b | Memory 3.0.0-beta.2 | Memory 3.0.0-beta.3 | Memory 3.0.0-beta.3+7e2546b | Lookups 3.0.0-beta.2 | Lookups 3.0.0-beta.3 | Lookups 3.0.0-beta.3+7e2546b | Cache 3.0.0-beta.2 | Cache 3.0.0-beta.3 | Cache 3.0.0-beta.3+7e2546b |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| small, cold | 3.16 s | 3.15 s | 2.43 s | 640 MB | 610 MB | 432 MB | 100 | 100 | 100 | 3.5 MB | 3.5 MB | 3.5 MB |
| small, warm | 0.67 s | 0.68 s | 0.61 s | 156 MB | 155 MB | 155 MB | 100 | 100 | 100 | 3.5 MB | 3.5 MB | 3.5 MB |
| medium, cold | 2.41 s | 3.00 s | 2.28 s | 565 MB | 647 MB | 432 MB | 50 | 104 | 104 | 1.5 MB | 1.9 MB | 1.9 MB |
| medium, warm | 0.95 s | 1.09 s | 1.04 s | 202 MB | 205 MB | 195 MB | 50 | 104 | 104 | 1.5 MB | 1.9 MB | 1.9 MB |
| large, cold | 4.89 s | 8.92 s | 7.07 s | 771 MB | 886 MB | 779 MB | 67 | 383 | 383 | 1.8 MB | 7.5 MB | 7.5 MB |
| large, warm | 3.27 s | 3.85 s | 3.58 s | 545 MB | 538 MB | 539 MB | 67 | 383 | 383 | 1.8 MB | 7.5 MB | 7.5 MB |

## Release age, enforce everything (['**'] at error)

| Repo | Time 3.0.0-beta.2 | Time 3.0.0-beta.3 | Time 3.0.0-beta.3+7e2546b | Memory 3.0.0-beta.2 | Memory 3.0.0-beta.3 | Memory 3.0.0-beta.3+7e2546b | Lookups 3.0.0-beta.2 | Lookups 3.0.0-beta.3 | Lookups 3.0.0-beta.3+7e2546b | Cache 3.0.0-beta.2 | Cache 3.0.0-beta.3 | Cache 3.0.0-beta.3+7e2546b |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| small, cold | 3.15 s | 3.23 s | 2.42 s | 661 MB | 612 MB | 424 MB | 100 | 100 | 100 | 3.5 MB | 3.5 MB | 3.5 MB |
| small, warm | 0.67 s | 0.69 s | 0.62 s | 154 MB | 155 MB | 155 MB | 100 | 100 | 100 | 3.5 MB | 3.5 MB | 3.5 MB |
| medium, cold | 2.46 s | 2.93 s | 2.32 s | 570 MB | 634 MB | 423 MB | 50 | 104 | 104 | 1.5 MB | 1.9 MB | 1.9 MB |
| medium, warm | 0.99 s | 1.10 s | 1.06 s | 200 MB | 205 MB | 205 MB | 50 | 104 | 104 | 1.5 MB | 1.9 MB | 1.9 MB |
| large, cold | 4.89 s | 8.64 s | 7.07 s | 775 MB | 889 MB | 792 MB | 67 | 383 | 383 | 1.8 MB | 7.5 MB | 7.5 MB |
| large, warm | 3.28 s | 3.79 s | 3.60 s | 545 MB | 538 MB | 541 MB | 67 | 383 | 383 | 1.8 MB | 7.5 MB | 7.5 MB |

## Output size

| Repo, scenario | JSON 3.0.0-beta.2 | JSON 3.0.0-beta.3 | JSON 3.0.0-beta.3+7e2546b | JSON gzip 3.0.0-beta.2 | JSON gzip 3.0.0-beta.3 | JSON gzip 3.0.0-beta.3+7e2546b | Console 3.0.0-beta.2 | Console 3.0.0-beta.3 | Console 3.0.0-beta.3+7e2546b |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| small, default | 71 KB | 82 KB | 82 KB | 5 KB | 6 KB | 6 KB | 31 KB | 59 KB | 59 KB |
| small, release-age | 187 KB | 195 KB | 195 KB | 11 KB | 12 KB | 12 KB | 59 KB | 87 KB | 87 KB |
| small, release-age-all | 187 KB | 195 KB | 195 KB | 11 KB | 12 KB | 12 KB | 59 KB | 87 KB | 87 KB |
| medium, default | 79 KB | 138 KB | 138 KB | 6 KB | 10 KB | 10 KB | 16 KB | 70 KB | 70 KB |
| medium, release-age | 141 KB | 250 KB | 250 KB | 11 KB | 18 KB | 18 KB | 33 KB | 101 KB | 101 KB |
| medium, release-age-all | 141 KB | 250 KB | 250 KB | 11 KB | 18 KB | 18 KB | 33 KB | 101 KB | 101 KB |
| large, default | 2,687 KB | 2,962 KB | 2,962 KB | 241 KB | 266 KB | 266 KB | 209 KB | 614 KB | 614 KB |
| large, release-age | 2,748 KB | 3,350 KB | 3,350 KB | 246 KB | 291 KB | 291 KB | 234 KB | 727 KB | 727 KB |
| large, release-age-all | 2,748 KB | 3,350 KB | 3,350 KB | 246 KB | 291 KB | 291 KB | 234 KB | 727 KB | 727 KB |
