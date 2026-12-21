# Recurring Data API outage — 26 November 2026

STATUS: RECOVERY VERIFIED; PROVIDER ROOT CAUSE AND PERMANENT REMEDIATION PENDING.

The approved full Supabase project restart restored the production backend.
The owner confirmed that the phone PWA opens and switches pages again. This
is a recovery result, not evidence that the recurring failure is eliminated.
No application, schema, RLS, business data, plan or compute-size change was
required for recovery. Existing scheduled workers resumed automatically.

## Evidence and timeline (UTC)

| Time | Observed evidence |
| --- | --- |
| 13 November | Previous incident had the same Data API pool failure and recovered after a project restart; see [previous report](PRODUCTION_OUTAGE_2026_11_13.md). |
| 22 November, 18:26:02 | Latest retained WhatsApp-worker Sentry event on release `7b6d8cdcb996` has `storage_code=PGRST003`; both worker RPCs returned 504. This establishes recurrence by this time, not its exact onset. |
| 26 November, about 12:05 | Canonical homepage, login, `/api/health`, manifest and service worker returned 200. Supabase Auth was reachable. Data API zero-row reads returned 503/PGRST002. |
| 12:08–12:09 | PostgREST service logs repeatedly reported pool-acquisition timeouts/PGRST003 while querying the PostgreSQL version, config, roles and schema cache; retry interval 32 seconds. |
| 12:08:59 | Direct PostgreSQL read succeeded: 13 total connections including background processes, maximum 60, no blocked sessions or idle transactions, and only one idle authenticator connection labelled `PostgREST 14.5`. Database uptime started 13 November. |
| 12:17:40 | New PostgreSQL start time after the explicitly approved full project restart. Transient startup failures cleared. |
| 12:18:31–34 | Service logs show PostgREST 14.5 starting, a ten-connection pool initializing and the schema cache loading successfully. |
| 12:19:50–51 | Authorized service-role HEAD requests with `limit=0` to memberships and businesses returned 200. Existing signed-in workspace rendered. |
| 12:31:09 | Ten idle authenticator connections; worker statement counters had advanced from 85,921/70,019 before recovery to 85,935/70,033. No manual worker invocation was used. |
| 12:39:17 | Database remained reachable with 22 total connections, zero lock waiters/idle transactions and ten idle PostgREST connections. Worker counters advanced to 85,943/70,041. |

Post-recovery gateway logs show the normal notification and WhatsApp worker
RPCs returning 200 each minute from 12:36 through 12:39. Authenticated browser
membership and booking reads also returned successful responses. These are
worker/API recovery observations, not proof of individual message delivery.

The dashboard showed low CPU, RAM around 61%, disk around 16%, and connection
usage below its limit. The configured `public` and `graphql_public` schemas
exist. No custom `pgrst.*` role/database setting was found. These observations
do not support changing table permissions, increasing connections, resizing
compute or changing the PWA cache as the repair for this incident.

The failure boundary is the hosted Data API's internal connection acquisition,
despite an accessible PostgreSQL server. The initiating condition is unproven.
An idle connection's application name is diagnostic evidence, not independently
verified container-image metadata.

## Recovery limits and version discrepancy

General settings displayed PostgREST 14.15, while database sessions identified
themselves as PostgREST 14.5 both before and after the restart. The 12:18:31
service startup log independently reports PostgREST 14.5. Support must reconcile
these values and identify the actual image/build and pre-restart pool state.

The offered Postgres update was 17.6.1.155 to 17.12.0.000. Its confirmation
warned of up to an hour offline and no downgrade. The dialog was cancelled;
no upgrade, pause/restore, paid resource change or automatic restart was made.
Supabase documents that a project upgrade also updates related services and
requires maintenance planning, backup and application verification. It is not
yet established that this offered upgrade addresses this failure. See
[Supabase upgrade guidance](https://supabase.com/docs/guides/platform/upgrading).

Upstream PostgREST merged a pool-capacity leak fix on 23 November, concerning
async exceptions between connection acquisition and release. It is a candidate
for provider investigation, not a confirmed diagnosis or an available hosted
patch for this project. See [PostgREST #5420](https://github.com/PostgREST/postgrest/pull/5420).

## Monitoring gaps

- `/api/health` checks application liveness only and remained 200 throughout
  the Data API outage. It cannot establish database-dependent readiness.
- Cron success can mean the HTTP worker request was queued/acknowledged; it
  cannot establish that deferred database work succeeded.
- Sentry displayed an exhausted error quota and paused new error ingestion.
  The absence of later Sentry events is not evidence of stability. Historical
  membership, render and rate-limit groups were not marked resolved.
- The new operator checker below runs only when invoked. Continuous monitoring
  and Sentry quota recovery are not implemented by this change.

## Read-only readiness check

Run from the repository root with Node 22+ and the existing trusted server
environment (`.env.local` is supported):

```sh
node scripts/check-production-readiness.mjs
node --test scripts/check-production-readiness.test.mjs
```

It requires `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, and
defaults to the canonical production app. `READINESS_APP_ORIGIN` can explicitly
select another HTTPS app origin. It does not use `NEXT_PUBLIC_APP_URL`, which
may point at localhost. Do not paste keys into command arguments or commit them.

The command issues one unauthenticated GET to `/api/health` and two authorized
HEAD requests to the membership/business Data API with `limit=0`, no count
request, no retries and an eight-second deadline per request. It follows no
redirects and sends credentials only to the configured Supabase origin. It
prints fixed check names, readiness, HTTP statuses, timings and bounded failure
categories; no rows, raw exceptions, response bodies or credentials are printed.
Exit 0 requires all three checks to pass; failures exit 1.

This is an operator tool, not a public endpoint. A passing result verifies the
basic service-role read path, not user RLS, fresh login, message delivery or
long-term reliability. In particular, anonymous reads returning 401/42501 after
recovery are expected permissions, not justification for granting public access.

Eight offline regression tests pass, including the observed false-green case
(app 200 with one REST endpoint 503), permission denial, wrong health response,
transport failure, deadline, invalid configuration and credential isolation.
Focused ESLint, formatting, three repository-governance tests and diff checks
pass. Repeated live checker runs return 200 for all three checks after recovery.
The local CI workflow change runs offline tests only, without production
credentials; no new GitHub run, commit, deployment or merge is claimed here.

## Supabase support escalation — sent with owner approval

At approximately 12:37 UTC, the dashboard confirmed **Support request sent**
and that a ticket was logged for MyKustomers, with a reply to the owner's
account email. No ticket number was displayed. Category: APIs and client
libraries; severity: High (recurring production impairment, explicitly marked
recovered). The form received a 2,222-character condensation of the report
below to fit its limit. Optional human/AI project access was turned off before
submission; no attachments, credentials or customer data were sent. Support
on this Free plan is best effort, without a guaranteed response time. Provider
response and permanent remediation remain pending.

**Subject:** Recurring hosted PostgREST pool outage despite healthy PostgreSQL

Project: `xtwzdgxbnlplsvcnmeje`, AWS eu-west-2, Free/Nano.

Please investigate a recurring production Data API outage on 13 and 26 November
2026. Full project restarts restore service, but the failure recurs. On
26 November at 12:08–12:09 UTC, PostgREST logs repeatedly reported PGRST003 pool
acquisition timeouts during version, config, role-settings and schema-cache
queries. Requests returned PGRST002/503 and worker RPCs returned PGRST003/504.
The latest retained app event already showed this failure on 22 November at
18:26:02 UTC. Auth and direct PostgreSQL reads remained available.

Immediately before recovery, pg_stat_activity showed 13 total connections
against max_connections=60, no blocked sessions or idle transactions, and just
one idle authenticator connection labelled `PostgREST 14.5`. Exposed schemas
public and graphql_public exist; no custom pgrst role/database overrides were
found. Dashboard CPU was approximately 5%, RAM 61%, disk 16%.

The owner-approved full project restart produced a new postmaster start time
of 2026-11-26 12:17:40.483009 UTC. Service-role zero-row HEAD reads were 200 by
12:19:51 UTC; workers resumed and the owner confirmed the PWA works again.
Post-restart sessions still identify as PostgREST 14.5, while General settings
displays 14.15. The database image is 17.6.1.155, with 17.12.0.000 offered.

Please:

1. Inspect pre-restart PostgREST/service metrics for exhausted/leaked internal
   pool capacity, connection acquisition failures or a stuck pool reaper, and
   identify the actual initiating condition.
2. Confirm the actual PostgREST image/version and explain the 14.5/14.15
   discrepancy. Check whether relevant upstream pool fixes, including #5420,
   apply to this hosted version.
3. Recommend a targeted, supported permanent remediation and confirm whether
   the offered project upgrade contains it, including expected downtime.
4. Advise how to detect this condition independently of healthy Auth/DB and
   whether the hosted service should recover automatically.

Please do not change the project's plan, compute, schema or data without owner
approval. No credentials, customer data or raw payloads are included here.
