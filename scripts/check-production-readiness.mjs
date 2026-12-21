import { pathToFileURL } from "node:url";

function httpsOrigin(value) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("Invalid origin");
  return url.origin;
}

// Operator-only: never import this module into a browser or public health route.
export async function checkReadiness(env, fetchImpl = fetch, timeoutMs = 8_000) {
  let appOrigin, supabaseOrigin, key;
  try {
    appOrigin = httpsOrigin(env.READINESS_APP_ORIGIN ?? "https://mykustomers.com");
    supabaseOrigin = httpsOrigin(env.NEXT_PUBLIC_SUPABASE_URL);
    key = env.SUPABASE_SERVICE_ROLE_KEY;
    if (typeof key !== "string" || !key.trim() || /\s/.test(key)) {
      throw new Error("Missing service key");
    }
  } catch {
    // Do not print invalid URLs, environment values or exception messages.
    return { ready: false, error: "invalid_configuration", checks: [] };
  }

  const probes = [
    { name: "app_liveness", url: `${appOrigin}/api/health`, method: "GET" },
    {
      name: "membership_data_api",
      url: `${supabaseOrigin}/rest/v1/business_members?select=business_id&limit=0`,
      method: "HEAD",
    },
    {
      name: "business_data_api",
      url: `${supabaseOrigin}/rest/v1/businesses?select=id&limit=0`,
      method: "HEAD",
    },
  ];

  const checks = await Promise.all(
    probes.map(async (probe) => {
      const started = performance.now();
      const signal = AbortSignal.timeout(timeoutMs);
      let status = null;
      let failure = null;
      try {
        const response = await fetchImpl(probe.url, {
          method: probe.method,
          headers:
            probe.method === "HEAD"
              ? { apikey: key, Authorization: `Bearer ${key}` }
              : {},
          signal,
          redirect: "error",
          cache: "no-store",
        });
        status = response.status;
        if (status !== 200) {
          failure = "http_error";
          await response.body?.cancel();
        } else if (probe.method === "GET") {
          const body = await response.json();
          if (body?.status !== "ok" || body?.service !== "my-customers") {
            failure = "unexpected_health_response";
          }
        }
        // HEAD plus limit=0 deliberately returns no rows, counts or response body.
      } catch {
        failure = signal.aborted ? "timeout" : "request_failed";
      }
      return {
        name: probe.name,
        ok: failure === null,
        status,
        duration_ms: Math.round(performance.now() - started),
        ...(failure ? { failure } : {}),
      };
    }),
  );
  return { ready: checks.every((check) => check.ok), checks };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    // Scheduled CI already supplies its environment. Do not install or load the
    // application (or local env files) just to perform three read-only probes.
    if (process.env.CI !== "true") {
      const { default: nextEnv } = await import("@next/env");
      nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error() {} });
    }
    const result = await checkReadiness(process.env);
    console.log(JSON.stringify(result));
    process.exitCode = result.ready ? 0 : 1;
  } catch {
    console.error(JSON.stringify({ ready: false, error: "checker_failed" }));
    process.exitCode = 1;
  }
}
