#!/usr/bin/env node
/**
 * Post-deploy smoke test. Hits the key public pages and APIs and fails
 * (exit 1) if any return an unexpected status or are too slow.
 *
 *   node scripts/smoke-test.mjs                      # https://www.bumayed.com
 *   node scripts/smoke-test.mjs https://bumayed.com  # any base URL
 *
 * Read-only: it never signs in, posts, or pays.
 */
const base = (
  process.argv[2] ||
  process.env.SMOKE_BASE_URL ||
  "https://www.bumayed.com"
).replace(/\/$/, "");
const SLOW_MS = 8000;

const checks = [
  {
    path: "/api/health",
    status: 200,
    json: (b) => b.status === "ok" && b.database === "ok",
  },
  { path: "/en", status: 200, contains: "BuMayed" },
  { path: "/ar", status: 200, contains: 'dir="rtl"' },
  { path: "/en/cars", status: 200 },
  { path: "/en/motorcycles", status: 200 },
  { path: "/en/boats", status: 200 },
  { path: "/en/plates", status: 200 },
  { path: "/en/mobile-numbers", status: 200 },
  { path: "/en/pricing", status: 200 },
  { path: "/en/auth/login", status: 200 },
  { path: "/en/auth/register", status: 200 },
  { path: "/en/about", status: 200 },
  { path: "/en/privacy", status: 200 },
  { path: "/en/terms", status: 200 },
  { path: "/api/listings?limit=1", status: 200 },
  { path: "/api/locations", status: 200 },
  { path: "/sitemap.xml", status: 200, contains: "<urlset" },
  { path: "/robots.txt", status: 200, contains: "Sitemap" },
  // Streamed pages keep 200 once loading.tsx starts the stream; Next.js then
  // marks the not-found page noindex instead (see Next docs: loading.js status codes).
  {
    path: "/en/this-page-does-not-exist",
    status: [200, 404],
    contains: 'content="noindex"',
  },
  // Protected areas must not be open to anonymous visitors.
  { path: "/api/admin/dashboard", status: [401, 403] },
  { path: "/api/payments", status: [401, 403] },
];

let failed = 0;
for (const c of checks) {
  const url = base + c.path;
  const t0 = Date.now();
  let line;
  try {
    const res = await fetch(url, {
      redirect: "manual",
      headers: { "User-Agent": "bumayed-smoke-test" },
    });
    const ms = Date.now() - t0;
    const want = Array.isArray(c.status) ? c.status : [c.status];
    const body = await res.text();
    const problems = [];
    if (!want.includes(res.status))
      problems.push(`status ${res.status}, want ${want.join("/")}`);
    if (c.contains && !body.includes(c.contains))
      problems.push(`missing "${c.contains}"`);
    if (c.json) {
      try {
        if (!c.json(JSON.parse(body)))
          problems.push(`unexpected body ${body.slice(0, 120)}`);
      } catch {
        problems.push("body is not JSON");
      }
    }
    if (ms > SLOW_MS) problems.push(`slow (${ms} ms)`);
    if (problems.length) failed++;
    line = `${problems.length ? "FAIL" : " ok "} ${String(res.status).padEnd(3)} ${String(ms).padStart(5)} ms  ${c.path}${problems.length ? "  <- " + problems.join("; ") : ""}`;
  } catch (err) {
    failed++;
    line = `FAIL ---     -     ${c.path}  <- ${err.message}`;
  }
  console.log(line);
}

console.log(
  `\n${checks.length - failed}/${checks.length} checks passed against ${base}`,
);
process.exit(failed ? 1 : 0);
