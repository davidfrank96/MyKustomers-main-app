# PR 101 scoped dependency security update

STATUS: IMPLEMENTED — LOCAL VERIFICATION PASSED; LATEST-HEAD CI AND MANUAL MERGE PENDING.

GitHub job [156838792832](https://github.com/davidfrank96/MyKustomers-main-app/actions/runs/50819714780/job/156838792832) failed the production dependency audit on commit `f62c5a7`. Its install summary reports nine vulnerabilities including development and inherited package findings; the audit policy correctly blocks moderate-or-higher production findings. At that commit, both dependency files matched `main` (`7b6d8cd`). The owner subsequently approved the six package families listed below; this follow-up applies those changes.

Baseline inventory: `package-lock.json`, SHA-256 `a5a8c85bb452f5118fbfb0efab02452d7505a31d67b4c935f3f8813a0820134a`. The initial read-only assessment queried npm's documented bulk advisory API using only public registry package names and exact locked versions. Advisory records establish affected versions, not exploitability in deployed application paths.

## Approved bounded changes

| Package       | Baseline affected copy / parent                                                                                             | Applied replacement                              |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `glob`        | 14.0.2 via `@sentry/bundler-plugins`; existing scoped override                                                              | 14.0.6 in that same override                     |
| `minimatch`   | 11.0.1 via `@typescript-eslint/typescript-estree`; existing scoped override. The `glob` copy 11.0.8 also has a low advisory | 11.0.10; keep the unaffected 3.1.5 ESLint copies |
| `semver`      | 6.3.1 via Babel/import/react tooling; 7.8.5 via Sharp, TypeScript ESLint and is-bun-module                                  | 6.3.2 and 7.8.6 within the existing major lines  |
| `terser`      | 5.51.2 via `minimizer-webpack-plugin`                                                                                       | 5.51.3                                           |
| `cross-spawn` | 7.0.6 via ESLint, development only; Windows-specific advisories                                                             | 7.1.1                                            |
| `ws`          | 8.21.3 via jsdom, development only                                                                                          | 8.23.0                                           |

The replacements were published to the official npm registry between 2 and 30 November 2026. Their declared Node engine ranges permit this repository's Node 22. Existing scoped overrides already cross their parents' original major ranges; this update changes only patch versions within those already-reviewed overrides. Other replacements fit their parents' existing caret ranges.

Only the two existing override values and affected lockfile entries change. Semver is re-hoisted while preserving the required major version for each parent. Unaffected minimatch 3.1.5 copies and all other package entries remain unchanged. No broad forced audit fix, new override, audit exception or gate bypass is applied. Application/framework versions, Supabase SDKs, schema, authentication and hosting architecture are unchanged.

## Verification

Updated lockfile SHA-256: `2cdd7ab02e53075800799488bb24590727d9cc9bb6f3235eb6562cfc4654f793`.

An isolated copy of the committed source, without application secrets, passed a clean `npm ci` reporting zero vulnerabilities. The unchanged `scripts/audit-dependencies.mjs` passed both production and full dependency checks. `npm ls` verified all affected dependency paths without invalid resolutions; no affected versions remain in the six reviewed families.

The full suite passed 1,234 tests with 24 existing environment-gated skips. All 33 audit-policy/readiness tests passed. Lint passed with zero errors and the existing unused-import warning in `tests/whatsapp-ui/control-fixture.mjs`; type checking and the optimized production build passed. The ordinary suites also passed before the update, while the original security audit failed. These compatibility controls and registry audit results validate dependency replacement; no exploit reproduction or production rollout is claimed.

Latest-head GitHub checks remain required before the owner's manual merge. Runtime Security retains its existing protected-target opt-in requirement. The dependency policy and its tests are unchanged, and the historical expired exception is not renewed. Deployment and live vulnerability status must not be inferred from local results.

## Advisory records

- `glob`: [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c), [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g).
- `minimatch`: [GHSA-cf2h-pxjq-68xw](https://github.com/advisories/GHSA-cf2h-pxjq-68xw), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4), low-severity [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w).
- `semver`: [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6), separate affected ranges for major versions 6 and 7.
- `terser`: [GHSA-6jpm-p5cq-9q44](https://github.com/advisories/GHSA-6jpm-p5cq-9q44).
- `cross-spawn`: [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh), [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f).
- `ws`: [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).

The production-classified copies include build-time dependencies and Sharp's semver dependency. Reachability was not proven by the version assessment. Do not dismiss alerts or describe the deployed lockfile as patched before release. The Supabase restart is separate recovery evidence and does not resolve these advisories.
