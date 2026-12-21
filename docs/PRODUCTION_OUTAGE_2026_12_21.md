# Supabase Data API recovery — 21 December 2026

STATUS: RECOVERY VERIFIED; PROVIDER REMEDIATION PENDING. Readiness scheduling is implemented locally and awaits manual merge and activation verification.

## Recovery evidence (UTC)

The owner authorized restoring Supabase while preserving the existing architecture and deferring Cloudflare. The existing project was restarted once through its supported dashboard control. No upgrade, plan/compute change, schema change, permission change, manual worker run, or message replay was performed.

- Before recovery, the application health endpoint returned 200 while both authorized zero-row Data API probes exceeded their eight-second deadlines. Earlier service logs confirmed `PGRST003`/504; the assessment's direct database snapshot showed 13 connections against a maximum of 60.
- The first fresh direct-database connection attempt used the configured direct host and timed out. The existing session-pooler connection subsequently worked. This connection-path limitation is not evidence that the earlier healthy database snapshot remained valid at every instant.
- The new PostgreSQL start time is **2026-12-21 14:02:59.304766 UTC**. Transient API 521 responses during restart cleared. PostgREST startup logs at 14:03:41 still identify version **14.5**; the settings UI says **14.15**.
- By approximately 14:04, app liveness, membership API and business API all returned 200. Probe durations were 386, 346 and 517 ms respectively.
- The existing signed-in Super Admin dashboard rendered its data. The owner independently confirmed: **PWA opens and pages work**, after closing/reopening and switching Home/Bookings.
- At 14:06:49, PostgreSQL showed 23 connections against 60, ten authenticator connections, zero lock waiters and zero idle transactions.
- Gateway logs show both notification RPCs returning 200 at 14:04, 14:05 and 14:06, with the WhatsApp claim RPC also observed at 14:07. This proves scheduled API processing resumed, not individual message delivery.
- Read-only scheduler metadata shows exactly one active cron job, one HTTP invocation in its function, and no loop. The scheduler was unchanged.
- At approximately 14:11, one local readiness run timed out on both HEAD probes. This did not establish a second production outage: both scheduled RPCs remained 200 through 14:11, a fresh dashboard load succeeded at 14:12, and subsequent independent Node HEAD/GET and curl HEAD checks returned 200 in 282–396 ms. The contemporaneous database snapshot retained ten idle authenticator connections and no blockers. The cause of that isolated timeout is unconfirmed; no second restart was performed.

## Minimal prevention and detection scope

`scripts/check-production-readiness.mjs` continues to perform only one application health GET and two service-role HEAD requests with `limit=0`. Requests have an eight-second deadline, no redirects and no retries. Output contains fixed names, statuses, durations and bounded failure categories, with no customer rows, credentials, response bodies or raw exceptions.

The CLI now skips application env-file loading when `CI=true`, so the independent monitor requires no npm installation, application build or third-party application dependency execution with production credentials.

`.github/workflows/production-readiness.yml` runs every 15 minutes away from the top of the hour and supports manual dispatch. The original repository and `main` guard exclude forks and other branches. Production secrets are scoped only to the probe step; repository access is read-only and checkout credentials are not persisted. It performs no deployment, migration, automatic restart or data mutation. Existing required CI gates remain unchanged.

The monitor pins the public production Supabase origin so a test-project URL cannot produce a false green result. Activation requires the owner's manual merge. Then run one manual check on `main`, confirm its GitHub result, observe a scheduled run, and verify Actions notification delivery to the owner. The existing repository service-role secret name is configured; its value is not readable through GitHub and has not yet been validated by this workflow.

GitHub scheduling can be delayed or dropped, and public-repository schedules disable after 60 days without repository activity. Scheduled notifications go to the last cron editor, subject to that account's Actions notification preferences. This is a lightweight independent readiness signal, not a guaranteed paging service or a repaired provider bug. Keep an external dead-man/uptime monitor as an operational follow-up if guaranteed detection is required. [GitHub schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## Provider follow-up — prepared, not sent

Reply to the existing Supabase ticket **SU-570206** with the following owner-reviewable text. It contains project and infrastructure diagnostics, with no credentials or customer data. Sending requires the owner's explicit approval to contact support.

> MyKustomers project xtwzdgxbnlplsvcnmeje, eu-west-2, has suffered another production Data API outage on 21 December 2026, following the incidents reported on 13 and 26 November. This incident is recovered, but the recurring cause remains unresolved.
>
> Before recovery, current service logs showed PGRST003 connection-pool acquisition failures and 504s for membership reads and the existing notification RPCs. The web app and Auth were reachable. The 13:34 UTC direct PostgreSQL snapshot had 13 connections against max_connections=60, no lock waiters or idle transactions, and one authenticator connection.
>
> One project restart restored service. PostgreSQL restarted at 14:02:59.304766 UTC. By approximately 14:04 the zero-row membership/business API checks returned 200, the signed-in dashboard loaded and the owner confirmed phone PWA navigation. Both worker RPCs returned 200 from 14:04–14:06. At 14:06:49 there were ten authenticator connections and no blockers.
>
> The 14:03:41 service startup log still reports PostgREST 14.5, while General settings displays 14.15. PostgreSQL is 17.6.1.155 and the dashboard offers 17.12.0.010. No upgrade was performed.
>
> Please confirm the actual Data API build and investigate its pre-restart pool state. Does upstream PostgREST #5420, merged 23 November, apply here, and does the offered supported upgrade include a remedy? Please provide the narrowest supported permanent remediation, expected downtime and verification steps. Please do not upgrade, resize, change billing, or change schema/data without owner approval.

Upstream [PostgREST #5420](https://github.com/PostgREST/postgrest/pull/5420) addresses leaked pool capacity under asynchronous exceptions. It remains a candidate for provider investigation, not a confirmed diagnosis of this project. A further scheduled restart would mask recurrence rather than establish remediation.

The current upstream [changelog](https://github.com/PostgREST/postgrest/blob/main/CHANGELOG.md) lists that pool-capacity fix under **Unreleased**. Do not assume the offered Supabase upgrade contains it without provider confirmation. Before another recovery action, corroborate any individual monitor failure with service logs and an independent application/read probe.

## Verification status

Live recovery and physical-phone navigation: VERIFIED. Continuous readiness activation, alert delivery, permanent provider remedy and long-term stability: PENDING. No individual customer delivery or fresh password-login test is claimed.

Local verification: nine offline readiness tests, three repository-governance tests, focused ESLint, Prettier, YAML parsing and whitespace checks passed. The full ordinary test suite passed **1,234 tests**, with **24 existing opt-in/environment-dependent tests skipped** (188 files passed, 21 skipped). No tests were disabled by this patch. GitHub CI and monitor activation are separate pending evidence.

The generated `next-env.d.ts` change predates this task and is excluded from the monitoring patch. The earlier assessment is retained locally as a separate report.
