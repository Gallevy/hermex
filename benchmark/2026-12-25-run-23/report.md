---
layout: default
title: Hermex benchmark 2026-12-25-run-23
---

# hermex benchmark: 2.11.1 vs 3.0.0-beta.1 vs 3.0.0-beta.2 vs 3.0.0-beta.3

Node v26.15.1, linux-x64, 4 CPUs, 15 GB RAM. Medians; network runs hit registry.npmjs.org.

## Install

| Metric | 2.11.1 | 3.0.0-beta.1 | 3.0.0-beta.2 | 3.0.0-beta.3 |
| --- | --- | --- | --- | --- |
| Tarball | 105 KB | 182 KB | 143 KB | 151 KB |
| hermex unpacked | 411 KB | 652 KB | 549 KB | 567 KB |
| node_modules | 25.3 MB | 29.4 MB | 19.4 MB | 19.4 MB |
| Packages | 52 | 55 | 51 | 51 |
| Startup (--version) | 149 ms | 132 ms | 139 ms | 140 ms |

Largest packages:

- 2.11.1: @swc/core-linux-x64-gnu 9.7 MB, zod 6.1 MB, lru-cache 2.3 MB, js-yaml 1.7 MB, glob 1.6 MB
- 3.0.0-beta.1: @swc/core-linux-x64-gnu 9.7 MB, zod 6.1 MB, oxc-parser 3.2 MB, @oxc-parser/binding-linux-x64-gnu 2.9 MB, js-yaml 1.7 MB
- 3.0.0-beta.2: zod 6.1 MB, oxc-parser 3.2 MB, @oxc-parser/binding-linux-x64-gnu 2.9 MB, js-yaml 1.7 MB, glob 1.0 MB
- 3.0.0-beta.3: zod 6.1 MB, oxc-parser 3.2 MB, @oxc-parser/binding-linux-x64-gnu 2.9 MB, js-yaml 1.7 MB, glob 1.0 MB

## Repos

| Repo | Commit | Source files |
| --- | --- | --- |
| small: shadcn-ui/taxonomy | 298a885 | 129 |
| medium: excalidraw/excalidraw | 9743fa5 | 846 |
| large: supabase/supabase | 0ceff90 | 9,264 |

## No config (no registry calls)

| Repo | Time 2.11.1 | Time 3.0.0-beta.1 | Time 3.0.0-beta.2 | Time 3.0.0-beta.3 | Memory 2.11.1 | Memory 3.0.0-beta.1 | Memory 3.0.0-beta.2 | Memory 3.0.0-beta.3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| small | 0.32 s | 0.29 s | 0.24 s | 0.25 s | 141 MB | 136 MB | 105 MB | 106 MB |
| medium | 1.31 s | 1.30 s | 0.55 s | 0.62 s | 246 MB | 246 MB | 152 MB | 177 MB |
| large | 15.8 s | 7.96 s | 1.97 s | 2.31 s | 1213 MB | 1185 MB | 519 MB | 509 MB |

## Release age, typical config

| Repo | Time 2.11.1 | Time 3.0.0-beta.1 | Time 3.0.0-beta.2 | Time 3.0.0-beta.3 | Memory 2.11.1 | Memory 3.0.0-beta.1 | Memory 3.0.0-beta.2 | Memory 3.0.0-beta.3 | Lookups 2.11.1 | Lookups 3.0.0-beta.1 | Lookups 3.0.0-beta.2 | Lookups 3.0.0-beta.3 | Cache 2.11.1 | Cache 3.0.0-beta.1 | Cache 3.0.0-beta.2 | Cache 3.0.0-beta.3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| small, cold | 0.88 s | 4.23 s | 2.05 s | 2.06 s | 421 MB | 673 MB | 632 MB | 616 MB | 7 | 100 | 100 | 100 | 36.4 MB | 306.5 MB | 3.5 MB | 3.5 MB |
| small, warm | 0.50 s | 1.47 s | 0.42 s | 0.43 s | 300 MB | 667 MB | 157 MB | 158 MB | 7 | 100 | 100 | 100 | 36.4 MB | 306.5 MB | 3.5 MB | 3.5 MB |
| medium, cold | 2.00 s | 3.57 s | 1.65 s | 1.99 s | 485 MB | 726 MB | 592 MB | 612 MB | 2 | 50 | 50 | 104 | 39.0 MB | 156.2 MB | 1.5 MB | 1.9 MB |
| medium, warm | 1.48 s | 1.95 s | 0.65 s | 0.73 s | 345 MB | 493 MB | 199 MB | 209 MB | 2 | 50 | 50 | 104 | 39.0 MB | 156.2 MB | 1.5 MB | 1.9 MB |
| large, cold | 17.8 s | 10.5 s | 3.17 s | 5.82 s | 1215 MB | 1208 MB | 769 MB | 872 MB | 51 | 67 | 67 | 383 | 119.6 MB | 183.6 MB | 1.8 MB | 7.5 MB |
| large, warm | 16.2 s | 8.57 s | 2.09 s | 2.50 s | 1314 MB | 1454 MB | 543 MB | 538 MB | 51 | 67 | 67 | 383 | 119.6 MB | 183.6 MB | 1.8 MB | 7.5 MB |

## Release age, enforce everything (['**'] at error)

| Repo | Time 2.11.1 | Time 3.0.0-beta.1 | Time 3.0.0-beta.2 | Time 3.0.0-beta.3 | Memory 2.11.1 | Memory 3.0.0-beta.1 | Memory 3.0.0-beta.2 | Memory 3.0.0-beta.3 | Lookups 2.11.1 | Lookups 3.0.0-beta.1 | Lookups 3.0.0-beta.2 | Lookups 3.0.0-beta.3 | Cache 2.11.1 | Cache 3.0.0-beta.1 | Cache 3.0.0-beta.2 | Cache 3.0.0-beta.3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| small, cold | 9.62 s | 9.46 s | 2.16 s | 2.13 s | 592 MB | 681 MB | 623 MB | 671 MB | 906 | 906 | 100 | 100 | 614.2 MB | 614.2 MB | 3.5 MB | 3.5 MB |
| small, warm | 2.51 s | 2.62 s | 0.43 s | 0.45 s | 718 MB | 874 MB | 156 MB | 159 MB | 906 | 906 | 100 | 100 | 614.2 MB | 614.2 MB | 3.5 MB | 3.5 MB |
| medium, cold | 15.4 s | 13.9 s | 1.65 s | 2.03 s | 714 MB | 700 MB | 562 MB | 614 MB | 1138 | 1138 | 50 | 104 | 1058.6 MB | 1058.6 MB | 1.5 MB | 1.9 MB |
| medium, warm | 4.99 s | 5.03 s | 0.65 s | 0.74 s | 709 MB | 977 MB | 201 MB | 205 MB | 1138 | 1138 | 50 | 104 | 1058.6 MB | 1058.6 MB | 1.5 MB | 1.9 MB |
| large, cold | 42.7 s | 34.9 s | 3.28 s | 5.90 s | 997 MB | 1202 MB | 782 MB | 889 MB | 2699 | 2699 | 67 | 383 | 1757.7 MB | 1757.7 MB | 1.8 MB | 7.5 MB |
| large, warm | 22.0 s | 14.4 s | 2.16 s | 2.58 s | 1916 MB | 1889 MB | 545 MB | 539 MB | 2699 | 2699 | 67 | 383 | 1757.7 MB | 1757.7 MB | 1.8 MB | 7.5 MB |

## Output size

| Repo, scenario | JSON 2.11.1 | JSON 3.0.0-beta.1 | JSON 3.0.0-beta.2 | JSON 3.0.0-beta.3 | JSON gzip 2.11.1 | JSON gzip 3.0.0-beta.1 | JSON gzip 3.0.0-beta.2 | JSON gzip 3.0.0-beta.3 | Console 2.11.1 | Console 3.0.0-beta.1 | Console 3.0.0-beta.2 | Console 3.0.0-beta.3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| small, default | 71 KB | 71 KB | 71 KB | 82 KB | 5 KB | 5 KB | 5 KB | 6 KB | 31 KB | 31 KB | 31 KB | 59 KB |
| small, release-age | 77 KB | 910 KB | 187 KB | 195 KB | 5 KB | 42 KB | 11 KB | 12 KB | 52 KB | 59 KB | 59 KB | 87 KB |
| small, release-age-all | 665 KB | 3,710 KB | 187 KB | 195 KB | 29 KB | 144 KB | 11 KB | 12 KB | 656 KB | 706 KB | 59 KB | 87 KB |
| medium, default | 79 KB | 79 KB | 79 KB | 138 KB | 6 KB | 6 KB | 6 KB | 10 KB | 16 KB | 16 KB | 16 KB | 70 KB |
| medium, release-age | 80 KB | 444 KB | 141 KB | 250 KB | 6 KB | 24 KB | 11 KB | 18 KB | 27 KB | 33 KB | 33 KB | 101 KB |
| medium, release-age-all | 822 KB | 4,055 KB | 141 KB | 250 KB | 36 KB | 147 KB | 11 KB | 18 KB | 832 KB | 927 KB | 33 KB | 101 KB |
| large, default | 2,686 KB | 2,687 KB | 2,687 KB | 2,962 KB | 241 KB | 241 KB | 241 KB | 266 KB | 209 KB | 209 KB | 209 KB | 614 KB |
| large, release-age | 2,704 KB | 3,031 KB | 2,748 KB | 3,350 KB | 242 KB | 258 KB | 246 KB | 291 KB | 215 KB | 234 KB | 234 KB | 727 KB |
| large, release-age-all | 4,412 KB | 8,435 KB | 2,748 KB | 3,350 KB | 309 KB | 469 KB | 246 KB | 291 KB | 1,750 KB | 1,960 KB | 234 KB | 727 KB |
