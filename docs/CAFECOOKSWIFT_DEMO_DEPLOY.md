# Cafe Cook Swift demo (`cafecookswift.falconswift.online`)

Uses the same Flame 9 Postgres/Auth stack, but a **separate demo shop** (menu cloned from Flame 9; cashier cleared on bootstrap).

## 1) Root — apply SQL migration

```bash
cd /home/falconswift-flame9/flame9-src
git pull
docker exec -i flame9-db-1 psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  < supabase/migrations/20261229_cafecookswift_clone_catalog.sql
```

## 2) Bootstrap demo shop + users (from your PC)

In `.env.local` set keys from `flame9-src/docker/.env`:

- `SUPABASE_URL=https://flame9.falconswift.online/supabase`
- `SERVICE_ROLE_KEY=…`
- `CAFECOOK_SOURCE_SHOP_ID=` (Flame 9 menu shop uuid from `NEXT_PUBLIC_PUBLIC_MENU_SHOP_ID`)

```bash
node scripts/cafecookswift-bootstrap-demo.mjs
```

Save printed `CAFECOOK_DEMO_SHOP_ID` into `.env.local`.

Default logins:

| Role | Email | Password |
|------|-------|----------|
| Admin | demo-admin@cafecookswift.falconswift.online | DemoAdmin@2026 |
| Cashier | demo-cashier@cafecookswift.falconswift.online | DemoCashier@2026 |

Cashier: **Billing Desk + Order History** only.

## 3) CloudPanel Node site (port 3456)

`.env.local`:

```
CAFECOOK_SSH_USER=falconswift-cafecookswift
CAFECOOK_SSH_PASS=<CloudPanel site user password>
CAFECOOK_DEMO_SHOP_ID=<from bootstrap>
```

```bash
git push flame9 main
node scripts/cafecookswift-deploy-cloudpanel.mjs
```

CloudPanel must reverse-proxy `cafecookswift.falconswift.online` → `127.0.0.1:3456`.

Re-run bootstrap before demos to **clear cashier** and refresh menu clone.

No new Electron EXE required for the demo URL.