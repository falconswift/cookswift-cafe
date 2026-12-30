/**
 * Smoke-test Vercel / cloud Cook Swift: backend flags + deployment health API.
 * Usage: node scripts/verify-cloud-deployment.mjs [baseUrl]
 * Default baseUrl: https://cookswift-cafe.vercel.app
 */
const base = (process.argv[2] || "https://cookswift-cafe.vercel.app").replace(/\/$/, "");
const healthUrl = `${base}/api/health/deployment`;

const res = await fetch(healthUrl, { cache: "no-store" });
const body = await res.json().catch(() => ({}));

console.log("GET", healthUrl);
console.log("HTTP", res.status);
console.log(JSON.stringify(body, null, 2));

if (!res.ok || !body.healthy) {
  console.error("\nCloud deployment check FAILED.");
  console.error("Fix Vercel env: NEXT_PUBLIC_SUPABASE_*, SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL (Neon).");
  process.exit(1);
}

console.log("\nCloud deployment check OK (Supabase + Postgres mode).");