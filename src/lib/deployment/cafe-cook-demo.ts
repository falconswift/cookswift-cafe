import type { PanelAccess } from "@/lib/auth/rbac";
import { DEFAULT_PANEL_ACCESS } from "@/lib/auth/rbac";
import { isFlame9Brand } from "@/lib/deployment/flame9-brand";

export function isCafeCookDemoBrandEnv(): boolean {
  if (process.env.NEXT_PUBLIC_DEMO_SITE === "true") return true;
  const brand = (process.env.NEXT_PUBLIC_BRAND || "").toLowerCase();
  return brand === "cafecookswift" || brand === "cafe-cook";
}

/** Public demo tenant at cafecookswift.falconswift.online */
export function isCafeCookDemoSite(): boolean {
  if (isCafeCookDemoBrandEnv()) return true;
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host === "cafecookswift.falconswift.online") return true;
    if (host.endsWith(".vercel.app") && host.includes("cookswift")) return true;
  }
  return false;
}

/** Cook Swift / Flame 9: single restaurant tenant — no industry picker or multi-business UI. */
export function isRestaurantOnlyTenant(): boolean {
  if (isFlame9Brand()) return true;
  return isCafeCookDemoSite();
}

export type DemoLoginPair = { email: string; password: string; label: string };

/** Shown on login + used by bootstrap script (public demo passwords). */
export function getCafeCookDemoLogins(): { admin: DemoLoginPair; cashier: DemoLoginPair } {
  return {
    admin: {
      label: "Demo Admin",
      email:
        process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL?.trim() ||
        "demo-admin@cafecookswift.falconswift.online",
      password: process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD?.trim() || "DemoAdmin@2026",
    },
    cashier: {
      label: "Demo Cashier",
      email:
        process.env.NEXT_PUBLIC_DEMO_STAFF_EMAIL?.trim() ||
        "demo-cashier@cafecookswift.falconswift.online",
      password: process.env.NEXT_PUBLIC_DEMO_STAFF_PASSWORD?.trim() || "DemoCashier@2026",
    },
  };
}

/** Cashier: billing desk + order history only. */
export function demoCashierPanelPermissions(): Record<string, PanelAccess> {
  const off: PanelAccess = { ...DEFAULT_PANEL_ACCESS };
  const keys = [
    "dashboard",
    "pos",
    "sales",
    "products",
    "categories",
    "brands",
    "units",
    "purchase",
    "returns",
    "expenses",
    "khata",
    "registers",
    "accounts",
    "reports",
    "restaurant_pos",
    "restaurant_active_bills",
    "restaurant_orders",
    "restaurant_kot",
    "restaurant_kds",
    "restaurant_menu",
    "restaurant_tables",
    "restaurant_deals",
    "restaurant_modifiers",
    "restaurant_recipes",
    "restaurant_stations",
    "restaurant_riders",
    "restaurant_reports",
    "staff",
    "backup",
    "settings",
  ] as const;
  const panels: Record<string, PanelAccess> = {};
  for (const k of keys) panels[k] = { ...off };
  panels.restaurant_active_bills = { read: true, write: true, edit: true, delete: false };
  panels.restaurant_orders = { read: true, write: false, edit: false, delete: false };
  return panels;
}