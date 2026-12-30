# Vercel + Neon deploy (cookswift-cafe)

This app is **Next.js** and talks to **Supabase** (Auth + REST) and **Postgres** (`DATABASE_URL`). Neon gives you managed Postgres; you still need Supabase URL + keys unless you run a full self-hosted stack.

## Do not mix with personal TRADING Neon

| | Cook Swift (this repo) | Personal TRADING (leave alone) |
|--|------------------------|--------------------------------|
| Org | `org-orange-brook-63861104` | `org-dawn-butterfly-25019919` |
| Project | `damp-forest-89150687` | `royal-feather-62201936` (TADE) |
| Branch | `br-super-hat-brniapaf` | (default on TADE) |

This folder is pinned via `.neon/` to **damp-forest** only. CLI commands here should use a Neon login that can see org-orange-brook, not the personal `ahmadraufrauf761` / TRADING account.

```powershell
npx neon@latest login --profile cookswift
npx neon@latest link --org-id org-orange-brook-63861104 --project-id damp-forest-89150687 --branch br-super-hat-brniapaf --no-env-pull -y --profile cookswift
```

Use `--profile DEFAULT` (or no flag) only for TRADING/TADE work in another directory.

## Neon identifiers (Cook Swift org)

| Item | ID |
|------|-----|
| Organization | `org-orange-brook-63861104` |
| Project | `damp-forest-89150687` |
| Branch | `br-super-hat-brniapaf` |

## 1. Neon connector in Cursor (plugin + MCP)

Already done on this machine:

- **Plugin:** `neon-postgres` for Cursor (`npx neon@latest plugins --agent cursor`)
- **Skills:** under `.agents/skills/neon*`
- **MCP config:** `.cursor/mcp.json` (contains a secret — never commit)

### If the branch/project is not found

`neon init` must run while logged into the Neon account that **owns org-orange-brook-63861104**. The CLI profile on this PC may be a personal org only.

1. In a terminal (project root):

   ```bash
   npx neon@latest logout
   npx neon@latest login
   ```

   Sign in with the **team / Falcon** account that sees project **damp-forest-89150687**.

2. Link project + branch + MCP (project-scoped):

   ```bash
   npx neon@latest init -y ^
     --org-id org-orange-brook-63861104 ^
     --project-id damp-forest-89150687 ^
     --branch br-super-hat-brniapaf ^
     --agent cursor ^
     --mcp-auth oauth ^
     --mcp-config-location project ^
     --mcp-project-scoped
   ```

   On Mac/Linux use `\` instead of `^`.

3. **Reload Cursor:** Command Palette → `Developer: Reload Window`.

4. In chat, ask: **Get started with Neon** and approve MCP actions when prompted.

### OAuth-only MCP (no API key in repo)

Copy `.cursor/mcp.json.example` → `.cursor/mcp.json`, leave `headers` empty, reload Cursor, complete browser sign-in when Neon MCP runs.

## 2. Connection strings from Neon branch

After login to the correct org:

```bash
npx neon@latest connection-string damp-forest-89150687 --branch br-super-hat-brniapaf --pooled
npx neon@latest connection-string damp-forest-89150687 --branch br-super-hat-brniapaf
```

Use **pooled** for `DATABASE_URL` on Vercel and **direct** for `DIRECT_DATABASE_URL` / migrations.

Apply Supabase SQL migrations to that database (schema + RPCs), e.g. files under `supabase/migrations/`, before expecting POS/KOT to work.

**Important:** The POS UI uses **Supabase REST + Auth** in the browser. Neon is **Postgres only** unless you enable Neon **Data API** or keep a Supabase gateway (e.g. `https://cafecookswift.falconswift.online/supabase`) pointed at the **same** database. `DATABASE_URL` on Vercel is for server-side scripts/API; it does not replace `NEXT_PUBLIC_SUPABASE_URL`.

Push env to Vercel after linking the project:

```bash
node scripts/push-vercel-production-env.mjs
npx vercel deploy --prod --archive=tgz
```

Set `CAFECOOK_ANON_KEY` / `CAFECOOK_SERVICE_ROLE_KEY` in `.env.local` if keys must match the Flame 9 Kong stack (not `theaccounts.cloud` keys).

## Verify (all panels use cloud DB — no SQLite)

After deploy:

```bash
node scripts/verify-cloud-deployment.mjs https://cookswift-cafe.vercel.app
```

Or open `GET /api/health/deployment` — expect `"healthy": true`, `"backend": "supabase-cloud"`.

**Transactions (POS, KOT, checkout, khata, etc.)** go through **Supabase RPC / REST** to Postgres. They do not use the browser SQLite path when `NEXT_PUBLIC_USE_LOCAL_SQLITE=false`. `DATABASE_URL` (Neon or VPS) must match the **same** database behind your Supabase API, or data will disagree between server scripts and the live app.

## 3. Vercel deploy (GitHub → cookswift-cafe)

1. [Vercel](https://vercel.com) → **Add New Project** → import **`falconswift/cookswift-cafe`**.
2. **Root Directory:** repository root (where `package.json` lives).
3. **Framework:** Next.js (repo includes `vercel.json`: Node **20.x**, skips optional `better-sqlite3` on install).
4. In project **Settings → General → Node.js Version**, choose **20.x** (not 26).
5. **Integrations** → **Neon** → connect org → project **damp-forest-89150687** → branch **br-super-hat-brniapaf**.  
   Vercel will add `DATABASE_URL` (and often `POSTGRES_*`) automatically.
6. Add **remaining** environment variables from `.env.example` (Production):

   | Variable | Notes |
   |----------|--------|
   | `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase/Kong URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Server only — mark sensitive |
   | `DIRECT_DATABASE_URL` | Neon **direct** string if not set by integration |
   | `NEXT_PUBLIC_PLATFORM_SHOP_ID` | Demo shop UUID |
   | `NEXT_PUBLIC_USE_MOCK` | `false` for live |

7. Deploy. CLI alternative after `npx vercel@latest login`:

   ```bash
   npx vercel@latest link
   npx vercel@latest env pull .env.vercel.local
   npx vercel@latest --prod
   ```

## 4. Sanity check

- Vercel build logs: no missing env for `NEXT_PUBLIC_*`.
- Neon console: branch **br-super-hat-brniapaf** has tables after migrations.
- App login: Supabase Auth must point at a project whose DB matches (or is the same Postgres behind your API).