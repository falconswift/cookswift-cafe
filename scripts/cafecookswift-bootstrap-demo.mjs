/**
 * Prepare Cafe Cook Swift demo shop on Flame 9 Postgres:
 * - ensure demo shop row
 * - clone menu from source shop (Flame 9)
 * - wipe cashier / receipts (flame9_reset_business_data)
 * - ensure demo admin + cashier users (GoTrue + profiles)
 *
 * Env (.env.local or VPS docker/.env via SSH):
 *   SUPABASE_URL, SERVICE_ROLE_KEY
 *   CAFECOOK_SOURCE_SHOP_ID (default: flame9 menu shop from NEXT_PUBLIC_PUBLIC_MENU_SHOP_ID)
 *   CAFECOOK_DEMO_SHOP_ID (optional; created if missing)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvFile(p) {
  if (!fs.existsSync(p)) return {};
  const out = {};
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.trim().match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    out[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

const local = { ...loadEnvFile(path.join(root, ".env")), ...loadEnvFile(path.join(root, ".env.local")) };

const url = (local.SUPABASE_URL || process.env.SUPABASE_URL || local.NEXT_PUBLIC_SUPABASE_URL || "").replace(
  /\/$/,
  ""
);
const key = local.SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || "";
const sourceShop =
  local.CAFECOOK_SOURCE_SHOP_ID ||
  process.env.CAFECOOK_SOURCE_SHOP_ID ||
  local.NEXT_PUBLIC_PUBLIC_MENU_SHOP_ID ||
  "";
let demoShop = local.CAFECOOK_DEMO_SHOP_ID || process.env.CAFECOOK_DEMO_SHOP_ID || "";

const adminEmail =
  local.DEMO_ADMIN_EMAIL || process.env.DEMO_ADMIN_EMAIL || "demo-admin@cafecookswift.falconswift.online";
const adminPass = local.DEMO_ADMIN_PASSWORD || process.env.DEMO_ADMIN_PASSWORD || "DemoAdmin@2026";
const cashierEmail =
  local.DEMO_STAFF_EMAIL || process.env.DEMO_STAFF_EMAIL || "demo-cashier@cafecookswift.falconswift.online";
const cashierPass = local.DEMO_STAFF_PASSWORD || process.env.DEMO_STAFF_PASSWORD || "DemoCashier@2026";

if (!url || !key) {
  console.error("Need SUPABASE_URL and SERVICE_ROLE_KEY");
  process.exit(1);
}
if (!sourceShop) {
  console.error("Need CAFECOOK_SOURCE_SHOP_ID or NEXT_PUBLIC_PUBLIC_MENU_SHOP_ID");
  process.exit(1);
}

const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  "Content-Type": "application/json",
};

async function rest(pathSuffix, init = {}) {
  const res = await fetch(`${url}${pathSuffix}`, { ...init, headers: { ...headers, ...init.headers } });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) {
    throw new Error(`${pathSuffix} ${res.status}: ${typeof json === "object" ? JSON.stringify(json) : text}`);
  }
  return json;
}

const cashierPanels = {
  panels: {
    restaurant_active_bills: { read: true, write: true, edit: true, delete: false },
    restaurant_orders: { read: true, write: false, edit: false, delete: false },
  },
  max_discount_percentage: 0,
};

const adminPanels = { panels: true };

async function ensureDemoShop() {
  if (demoShop) {
    const row = await rest(`/rest/v1/shops?id=eq.${demoShop}&select=id,name`);
    if (row?.[0]?.id) return demoShop;
  }
  demoShop = randomUUID();
  await rest("/rest/v1/shops", {
    method: "POST",
    body: JSON.stringify([
      {
        id: demoShop,
        name: "Cafe Cook Swift Demo",
        industry_type: "restaurant",
        subscription_tier: "premium",
        allow_negative_stock: true,
      },
    ]),
  });
  console.log("Created demo shop", demoShop);
  return demoShop;
}

async function authAdminCreate(userId, email, password, metadata) {
  const res = await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      id: userId,
      email,
      password,
      email_confirm: true,
      user_metadata: metadata,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok && !String(body?.msg || body?.message || "").includes("already")) {
    throw new Error(`auth admin create ${email}: ${JSON.stringify(body)}`);
  }
}

async function authAdminUpdatePassword(userId, password) {
  await fetch(`${url}/auth/v1/admin/users/${userId}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ password, email_confirm: true }),
  });
}

async function upsertDemoUser({ email, password, name, role, permissions }) {
  const existing = await rest(
    `/rest/v1/user_profiles?email=ilike.${encodeURIComponent(email)}&select=id,email`
  );
  let userId = existing?.[0]?.id;
  if (!userId) {
    userId = randomUUID();
    await authAdminCreate(userId, email, password, { name, email });
    await rest("/rest/v1/user_profiles", {
      method: "POST",
      body: JSON.stringify([
        {
          id: userId,
          shop_id: demoShop,
          email,
          name,
          role,
          permissions,
        },
      ]),
    });
    await rest("/rest/v1/user_shops", {
      method: "POST",
      body: JSON.stringify([{ user_id: userId, shop_id: demoShop, role }]),
    });
    console.log("Created user", email, role);
  } else {
    await authAdminUpdatePassword(userId, password);
    await rest(`/rest/v1/user_profiles?id=eq.${userId}`, {
      method: "PATCH",
      body: JSON.stringify({ shop_id: demoShop, role, permissions, name }),
    });
    console.log("Updated user", email);
  }
}

async function main() {
  await ensureDemoShop();

  console.log("Clone catalog", sourceShop, "->", demoShop);
  try {
    const clone = await rest("/rest/v1/rpc/cafecookswift_clone_restaurant_catalog", {
      method: "POST",
      body: JSON.stringify({ p_source_shop: sourceShop, p_target_shop: demoShop }),
    });
    console.log("Clone:", clone);
  } catch (e) {
    console.warn("Clone RPC failed (run migration 20261229 on Postgres first):", e.message);
  }

  console.log("Reset business data on demo shop…");
  const reset = await rest("/rest/v1/rpc/flame9_reset_business_data", {
    method: "POST",
    body: JSON.stringify({ p_shop_id: demoShop }),
  });
  console.log("Reset:", reset);

  await upsertDemoUser({
    email: adminEmail.toLowerCase(),
    password: adminPass,
    name: "Demo Admin",
    role: "superadmin",
    permissions: adminPanels,
  });
  await upsertDemoUser({
    email: cashierEmail.toLowerCase(),
    password: cashierPass,
    name: "Demo Cashier",
    role: "staff",
    permissions: cashierPanels,
  });

  console.log("\n=== Cafe Cook demo ready ===");
  console.log("CAFECOOK_DEMO_SHOP_ID=" + demoShop);
  console.log("Admin:", adminEmail, adminPass);
  console.log("Cashier:", cashierEmail, cashierPass);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});