# Continuous Integration

## Independent production readiness — 21 December 2026

`production-readiness.yml` is separate from required PR CI. After manual merge,
it schedules bounded app/Data API probes every 15 minutes and supports manual
dispatch on `main`. Forks and other branches are excluded. It uses only the
existing service-role secret in the probe step, a pinned public production
Supabase origin, Node 22 and
read-only repository permissions; no npm install, app build, migration, deploy,
or automatic recovery runs. Its sanitized exit status fails when any probe
fails. The checker uses supplied env only when `CI=true`.

Activation and owner Actions notification delivery must be verified after
merge. GitHub schedules can be delayed/dropped and public-repository schedules
disable after 60 inactive days. See [the runbook](PRODUCTION_OUTAGE_2026_12_21.md).

## Readiness checker regression coverage — 26 November 2026

The existing Tests job also runs
`node --test scripts/check-production-readiness.test.mjs`. These offline fixtures
verify that app liveness cannot hide unavailable Data API reads, enforce bounded
requests and prevent credential/error-detail output. No production probe runs
in this step and no secrets, scheduled workflow, deployment or migration were
added. Existing required checks and the protected Runtime Security guard remain
unchanged.

## Browser setup resilience — 19 November 2026

Run 44521754077 failed Profile/Social and Notification Contracts before browser
tests started: Ubuntu 26.04 APT downloads returned connection resets and
`Could not wait for server fd - select (11: Resource temporarily unavailable)`.
The same commit passed E2E, unit/integration tests, build, quality and dependency
security. This was an installation failure, not evidence of a failed UI assertion.

All three browser jobs now use `scripts/install-ci-browsers.sh`: APT retries
downloads three times with 30-second HTTP/HTTPS timeouts; the existing locked
Playwright installer gets at most three attempts, separated by ten seconds.
Each installation step has a ten-minute overall limit. Exhausted attempts or
the step timeout fail the job. `--no-install` requires the npm-ci-installed CLI.
No test is retried by this helper, skipped or weakened. OS image, package
mirrors, signature checks, browser versions, security gates and deployment
policy are unchanged. Local stubbed-command verification checks first-attempt
success, recovery after two failures, and nonzero exit after three failures;
GitHub's current-head run remains the real Linux installation/test evidence.
The governance test follows the shared installer and verifies that all three
browser jobs invoke it, both browser engines remain required, and exhausted
installation attempts retain their nonzero exit status.

## Communication and About — 12 October 2026

STATUS: IMPLEMENTED — VERIFICATION PENDING

The WhatsApp UI/Channels native database runner now exercises the additive operational migration and new RPCs/integrity trigger without cloud data. Existing real E2E requires the approved new production-backed RPCs. No required check or audit gate was skipped. See [verification report](COMMUNICATION_ABOUT_VERIFICATION.md).

## Stabilization checks — 8 October 2026

Existing Profile/Social job now includes Terms accessibility at ten widths and bounded action recovery in Chromium/WebKit; E2E also includes Terms. No workflow/security guard/required check or dependency exception was disabled or broadened. Current-head GitHub results are authoritative; raw full npm audit retains the exact existing dev-only exception. Manual user merge required. [Audit](PREPRODUCTION_STABILITY.md).

STATUS: VERIFIED

GitHub Actions workflow `.github/workflows/ci.yml` validates pull requests into
`main` and pushes to `main`. It does not deploy the application or apply any
database migration.

## Current E2E target finding — 2026-09-12

The intended non-production target described below is not the observed current
configuration: release verification found the existing E2E workflow creating its
recognizable synthetic fixtures in the Production-backed My Kustomers project.
Transactional email is set to development in CI. Two fixture users/businesses
left by cancelled notification-release runs were positively identified and
removed; successful suites retain their normal cleanup. Moving existing E2E
credentials to a dedicated project remains an operational follow-up. The new
Notification Contracts job is isolated to disposable native PostgreSQL and
loopback Auth/REST fixtures and reads no cloud credentials.

## Core Jobs

| Check name          | Commands and purpose                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Quality             | `npm ci`, lint, typecheck, and changed-file `git diff --check`                                                                                |
| Tests               | `npm ci` and unit, integration, static security, governance, and migration convention tests through `npm run test`                            |
| Build               | `npm ci` and the production Next.js build                                                                                                     |
| Dependency Security | `npm ci`, audit-policy regression tests, and `node scripts/audit-dependencies.mjs`                                                                                               |
| E2E                 | Chromium installation and the complete Playwright suite against its workflow-owned local server and dedicated non-production Supabase project |

CI uses Node 22 because `package.json` requires Node 22 or newer. Official
`actions/checkout@v7` and `actions/setup-node@v7` actions run with `contents:
read` permission. Superseded runs for the same pull request or branch are
cancelled. These action majors use the supported GitHub-hosted action runtime;
the previous v4 actions emitted a Node 20 deprecation warning in run #22.

The workflow was executed for the current release on pull request #5. Quality,
Tests, Build, Dependency Security, and E2E completed successfully after the
required non-production E2E secrets were installed. Runtime Security remained
intentionally skipped behind its documented protected-environment guard.

The Build job needs no Supabase or service-role values. Public configuration is
optional during compilation, and server-only functionality fails closed when a
required runtime boundary is actually invoked.

## E2E Secrets

The E2E job requires these repository or environment secrets for a dedicated
non-production Supabase project:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

`E2E_SIGNUP_EMAIL` is optional. When absent, only the controlled-inbox signup
case remains skipped as documented; ordinary authenticated product journeys
must run. The workflow validates required names without printing values.

On E2E failure, Playwright emits list output, GitHub annotations, and a JSON
report. A post-failure step parses that report and any textual error contexts,
redacts configured secret values, capability URLs, OAuth values, JWTs, bearer
tokens, and email addresses, and uploads only the sanitized output for seven
days. Raw traces, screenshots, videos, environment files, and browser storage
are deliberately excluded because current journeys traverse one-time
confirmation and feedback capabilities. Artifact preparation and upload run
only after the Playwright step fails and cannot convert a test failure into a
successful job.

Run #22 exposed a mobile-only race in the forged business-switch regression:
the test changed a hidden business ID and clicked in separate browser tasks, so
React hydration could restore the authorized ID before submission. The test now
changes the value and calls `requestSubmit` in one browser task. The original
form was correctly submitted when the value survived, and the server action's
membership validation and unavailable redirect remain unchanged.

## Runtime Security

The `Runtime Security` job is defined independently from E2E but guarded by the
repository variable:

- `RUNTIME_SECURITY_ENABLED=true`

When enabled, the job starts with the other jobs and uses the protected GitHub Environment
`supabase-runtime-security`, the three Supabase secrets listed above,
`PHASE2_RUNTIME_VERIFICATION=1`, and `PHASE2_SUPABASE_TARGET=test`. The target
must be a dedicated safe test/development project, never production. Until the
environment and secrets are configured, this job is intentionally skipped and
must not be represented as a CI runtime-security pass.

## Merge Policy

Recommended `main` branch protection:

- require a pull request before merge;
- require Quality, Tests, Build, E2E, and Dependency Security;
- require the branch to be current with `main` when practical;
- require conversation resolution;
- block force pushes and deletion;
- add Runtime Security as required only after its protected environment is
  configured and proven stable.

Merge conflict resolution must preserve current verified product and security
behavior, review files individually, retain immutable migrations, and pass the
full local and GitHub gates. Normal PR merge or a repository-established merge
method is preferred; shared history must not be rewritten.

## Deployment Boundary

Normal PR and `main` GitHub Actions workflows do not call Vercel, apply database
migrations, or mutate Supabase. A separate Vercel Git integration watches the
same repository and deploys merged `main` commits to Production. This separation
does not weaken the merge policy: required CI must pass and the pull request must
be conflict-free before merge. Preview receives no current runtime secrets, and
Vercel builds never apply migrations. The operational process and rollback
boundary are documented in `docs/DEPLOYMENT.md`.

## Notification Contracts

The independent `Notification Contracts` job compiles and tests the notification
foundation in a new native PostgreSQL cluster, then runs Chromium/WebKit UI
journeys against a loopback fixture service. It uses no cloud secrets or Docker,
never applies SQL to Supabase, and removes its disposable database. The fixture
browser tests prove UI/API integration, not real provider or physical-device
push delivery. Keep this job green alongside the existing required checks.

## Profile and Social Previews

The independent `Profile and Social Previews` job builds the production Next app
and tests Chromium/WebKit against loopback fixtures with no cloud credentials.
It covers the Profile ten-width matrix, actual reused editor/preference flows,
owner/member context, signed-out denial, business-owned OG PNG rendering, crawler
headers and zero writes. It changes no existing required check or runtime-security
guard. Local screenshot baselines are not a cross-OS pixel comparison in CI.

The vendor trust pass extends that same Profile and Social Previews job with
feedback/amendment/add-on ownership, full/cropped social images, and all nine
transactional email renders at mobile/desktop widths. The existing job and
required-check policy remain unchanged. Physical mail/social apps and controlled
Production delivery are separate release evidence.

## Golden stability verification

The Notification Contracts browser job now includes permanent shell geometry,
notification history, Preferences dismissal and confirmation terminal regressions.
Its normal development fixture mode remains unchanged. Optional local optimized
verification uses `NOTIFICATIONS_PRODUCTION_BUILD=1 npm run test:e2e:notifications`;
`NOTIFICATIONS_REUSE_BUILD=1` reuses a build produced with the same fixture values.
This mode uses an ephemeral loopback HTTPS proxy (existing OpenSSL) so WebKit can
retain Production Secure cookies. Certificate exceptions are limited to the test
process, including Chromium service workers; no trust store or app cookie change.

The approved retention migration and deterministic 72-hour boundary tests now run
by default in `npm run test:notifications:database`, including Notification Contracts
CI. CI uses only the disposable cluster; the explicitly approved live application
was a separate guarded transaction. PR CI never applies SQL to Supabase.
The optimized WebKit fetch error also reproduces on an isolated unchanged main
build; it is a pre-existing framework-path limitation, not a newly introduced
regression. See [the release evidence](GOLDEN_STABILITY_PASS.md).


## WhatsApp additive contracts

The existing Notification Contracts job now also runs `npm run test:whatsapp:database` in a disposable native cluster and the isolated WhatsApp browser suite. Required job names and production migration prohibition stay unchanged. The new tests read no cloud credentials. Existing E2E is separately credential-backed; protected Runtime Security remains opt-in and must use an approved non-production target.


## PR #95 publication gate — 2026-10-07

The initial Dependency Security run failed on existing lockfile advisories. Available compatible dependency patches were applied. The owner subsequently authorized a security-check exception if no compatible fix was available. Dependency Security remains required and now runs policy regression tests followed by separate production and full `npm audit --json --audit-level=moderate` reports. Only GHSA-vfj7-8cjw-p6xm in the exact reviewed development-only Next ESLint chain is accepted until 2026-10-21 00:00 UTC; all other moderate-or-higher findings, changed affected versions/installations, production findings, malformed reports and audit failures block CI. Low findings retain the existing threshold. This is temporary risk acceptance, not a patched dependency or a clean full audit. See [the scope and removal criteria](security.md#temporary-braces-risk-acceptance--2026-10-07). All other jobs and the protected Runtime Security guard remain unchanged. Merge remains manual after all enabled jobs pass; preview success is not Production deployment evidence.
