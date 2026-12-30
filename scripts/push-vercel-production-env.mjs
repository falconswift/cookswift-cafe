/**
 * Push Cafe Cook Swift production env to linked Vercel project.
 * Usage: node scripts/push-vercel-production-env.mjs
 *
 * Reads .env.local; overrides Supabase URL for VPS Postgres API (not SQLite).
 */
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";

const root = path.resolve(import.meta.dirname, "..");
const envPath = path.join(root, ".env.local");

function parseEnvFile(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 1) continue;
    const key = t.slice(0, i).trim();
    let val = t.slice(i + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const local = parseEnvFile(envPath);

const SUPABASE_API =
  process.env.VERCEL_SUPABASE_URL?.trim() ||
  "https://cafecookswift.falconswift.online/supabase";

const pairs = {
  NEXT_PUBLIC_BRAND: "cafecookswift",
  NEXT_PUBLIC_CLOUD_DEPLOY: "true",
  NEXT_PUBLIC_USE_LOCAL_SQLITE: "false",
  NEXT_PUBLIC_USE_MOCK: "false",
  NEXT_PUBLIC_SUPABASE_URL: SUPABASE_API,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: local.NEXT_PUBLIC_SUPABASE_ANON_KEY || local.CAFECOOK_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SUPABASE_SERVICE_ROLE_KEY || local.CAFECOOK_SERVICE_ROLE_KEY,
  NEXT_PUBLIC_PUBLIC_MENU_SHOP_ID:
    local.NEXT_PUBLIC_PUBLIC_MENU_SHOP_ID ||
    local.CAFECOOK_DEMO_SHOP_ID ||
    local.NEXT_PUBLIC_PLATFORM_SHOP_ID,
  DATABASE_URL: local.DATABASE_URL,
  DIRECT_DATABASE_URL: local.DIRECT_DATABASE_URL || local.DATABASE_URL,
  SUPABASE_DB_URL: local.SUPABASE_DB_URL || local.DATABASE_URL,
};

const missing = [];
if (!pairs.NEXT_PUBLIC_SUPABASE_ANON_KEY) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
if (!pairs.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
if (missing.length) {
  console.error("Missing in .env.local:", missing.join(", "));
  process.exit(1);
}

for (const [name, value] of Object.entries(pairs)) {
  if (!value) continue;
  console.log("Setting", name, "…");
  const isSecret = name === "SUPABASE_SERVICE_ROLE_KEY" || name === "DATABASE_URL" || name === "DIRECT_DATABASE_URL" || name === "SUPABASE_DB_URL";
  const typeFlag = isSecret ? ["--type", "secret"] : ["--type", "config"];
  const r = spawnSync(
    "npx",
    [
      "--yes",
      "vercel@latest",
      "env",
      "add",
      name,
      "--environment",
      "production",
      "--yes",
      "--force",
      ...typeFlag,
      "--value",
      value,
    ],
    {
      cwd: root,
      encoding: "utf8",
      shell: true,
      stdio: ["inherit", "inherit", "inherit"],
    },
  );
  if (r.status !== 0) {
    console.error("Failed:", name);
    process.exit(r.status ?? 1);
  }
}

console.log("Done. Run: npx vercel deploy --prod");