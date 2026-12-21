import assert from "node:assert/strict";
import test from "node:test";
import { copyFileSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { checkReadiness } from "./check-production-readiness.mjs";

const env = {
  READINESS_APP_ORIGIN: "https://app.example.test",
  NEXT_PUBLIC_SUPABASE_URL: "https://backend.example.test",
  SUPABASE_SERVICE_ROLE_KEY: "synthetic-test-secret",
};
const healthy = (url) =>
  url.endsWith("/api/health")
    ? Response.json({ status: "ok", service: "my-customers" })
    : new Response(null, { status: 200 });

test("requires app and both Data API reads; no credentials reach the app", async () => {
  const calls = [];
  const result = await checkReadiness(env, async (url, options) => {
    calls.push({ url, options });
    return healthy(url);
  });
  assert.equal(result.ready, true);
  assert.equal(calls.length, 3);
  assert.deepEqual(
    calls.map(({ options }) => options.method),
    ["GET", "HEAD", "HEAD"],
  );
  assert.deepEqual(calls[0].options.headers, {});
  for (const { url, options } of calls.slice(1)) {
    assert.equal(new URL(url).origin, env.NEXT_PUBLIC_SUPABASE_URL);
    assert.equal(new URL(url).searchParams.get("limit"), "0");
    assert.equal(options.headers.apikey, env.SUPABASE_SERVICE_ROLE_KEY);
    assert.equal(
      options.headers.Authorization,
      `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    );
    assert.equal(options.body, undefined);
  }
  for (const { options } of calls) {
    assert.equal(options.redirect, "error");
    assert.equal(options.cache, "no-store");
    assert.ok(options.signal instanceof AbortSignal);
  }
  assert.equal(JSON.stringify(result).includes(env.SUPABASE_SERVICE_ROLE_KEY), false);
});

for (const table of ["business_members", "businesses"]) {
  test(`green public health cannot hide unavailable ${table}`, async () => {
    const result = await checkReadiness(env, async (url) =>
      url.includes(`/rest/v1/${table}?`)
        ? Response.json(
            { code: "PGRST002", message: "private diagnostic" },
            { status: 503 },
          )
        : healthy(url),
    );
    assert.equal(result.ready, false);
    assert.equal(result.checks.filter((check) => !check.ok).length, 1);
    assert.equal(result.checks.find((check) => !check.ok).status, 503);
    assert.equal(JSON.stringify(result).includes("private diagnostic"), false);
  });
}

test("permission failures fail readiness without reading the response body", async () => {
  const result = await checkReadiness(env, async (url) =>
    url.endsWith("/api/health")
      ? healthy(url)
      : {
          status: 401,
          json() {
            throw new Error("must not read rows or errors");
          },
        },
  );
  assert.equal(result.ready, false);
  assert.equal(result.checks[1].failure, "http_error");
});

test("rejects wrong app response even when all HTTP statuses are 200", async () => {
  const result = await checkReadiness(env, async (url) =>
    url.endsWith("/api/health")
      ? Response.json({ status: "ok", service: "another-app" })
      : healthy(url),
  );
  assert.equal(result.ready, false);
  assert.equal(result.checks[0].failure, "unexpected_health_response");
});

test("redirects and transport failures cannot leak exception details", async () => {
  const result = await checkReadiness(env, async (_url, options) => {
    assert.equal(options.redirect, "error");
    throw new Error(`redirect ${env.SUPABASE_SERVICE_ROLE_KEY}`);
  });
  assert.equal(result.ready, false);
  assert.ok(result.checks.every((check) => check.failure === "request_failed"));
  assert.equal(JSON.stringify(result).includes(env.SUPABASE_SERVICE_ROLE_KEY), false);
});

test("bounds unavailable requests with an abort deadline", async () => {
  // Keep Node alive while AbortSignal.timeout's unreferenced timer fires.
  const keepAlive = setInterval(() => {}, 1_000);
  try {
    const result = await checkReadiness(
      env,
      (_url, { signal }) =>
        new Promise((_, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        }),
      10,
    );
    assert.equal(result.ready, false);
    assert.ok(result.checks.every((check) => check.failure === "timeout"));
  } finally {
    clearInterval(keepAlive);
  }
});

test("invalid or missing configuration fails before any request", async () => {
  for (const invalid of [
    { ...env, SUPABASE_SERVICE_ROLE_KEY: undefined },
    { ...env, SUPABASE_SERVICE_ROLE_KEY: " " },
    { ...env, NEXT_PUBLIC_SUPABASE_URL: undefined },
    { ...env, NEXT_PUBLIC_SUPABASE_URL: "http://backend.example.test" },
    { ...env, NEXT_PUBLIC_SUPABASE_URL: "https://user:secret@backend.example.test" },
    { ...env, NEXT_PUBLIC_SUPABASE_URL: "https://backend.example.test/private" },
    { ...env, READINESS_APP_ORIGIN: "https://app.example.test?secret=value" },
  ]) {
    const result = await checkReadiness(invalid, () => assert.fail("No request allowed"));
    assert.deepEqual(result, {
      ready: false,
      error: "invalid_configuration",
      checks: [],
    });
  }
});

test("CI entrypoint works without application dependencies and ignores local env files", () => {
  // macOS /var is a symlink; Node resolves an entry module to its real path.
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "myk-readiness-")));
  try {
    const script = join(directory, "check.mjs");
    copyFileSync(new URL("./check-production-readiness.mjs", import.meta.url), script);
    writeFileSync(
      join(directory, ".env.local"),
      "SUPABASE_SERVICE_ROLE_KEY=must-not-load\n",
    );
    const result = spawnSync(process.execPath, [script], {
      cwd: directory,
      env: { CI: "true" },
      encoding: "utf8",
      timeout: 5_000,
    });
    assert.equal(result.status, 1);
    assert.equal(result.stderr, "");
    assert.deepEqual(JSON.parse(result.stdout), {
      ready: false,
      error: "invalid_configuration",
      checks: [],
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
