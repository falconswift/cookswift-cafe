import { NextResponse } from "next/server";
import {
  describeDatabaseBackend,
  getDatabaseBackend,
} from "@/lib/database/backend";
import {
  getDatabaseUrl,
  isCloudPostgresDeployment,
} from "@/lib/config";
import { createServiceSupabaseClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Ops check: cloud backend, Supabase reachability, Postgres env present. */
export async function GET() {
  const timestamp = new Date().toISOString();
  const backend = getDatabaseBackend();
  const cloud = isCloudPostgresDeployment();
  const hasDbUrl = Boolean(getDatabaseUrl()?.trim());
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const hasAnon = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());

  let supabaseOk = false;
  let supabaseDetail = "skipped";
  if (backend === "supabase-cloud" && hasSupabaseUrl && hasAnon) {
    try {
      const sb = createServiceSupabaseClient();
      const { error } = await sb.from("shops").select("id").limit(1);
      supabaseOk = !error;
      supabaseDetail = error ? error.message : "ok";
    } catch (e) {
      supabaseDetail = e instanceof Error ? e.message : "error";
    }
  }

  const healthy =
    cloud &&
    backend === "supabase-cloud" &&
    hasSupabaseUrl &&
    hasAnon &&
    supabaseOk;

  let supabaseHost: string | null = null;
  if (hasSupabaseUrl) {
    try {
      supabaseHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim()).host;
    } catch {
      supabaseHost = null;
    }
  }

  return NextResponse.json(
    {
      healthy,
      timestamp,
      backend,
      describe: describeDatabaseBackend(),
      cloudPostgres: cloud,
      env: {
        hasSupabaseUrl,
        hasAnonKey: hasAnon,
        hasDatabaseUrl: hasDbUrl,
        useLocalSqlite: process.env.NEXT_PUBLIC_USE_LOCAL_SQLITE,
        brand: process.env.NEXT_PUBLIC_BRAND,
      },
      supabase: { ok: supabaseOk, detail: supabaseDetail },
      configuredSupabaseHost: supabaseHost,
    },
    { status: healthy ? 200 : 503 },
  );
}