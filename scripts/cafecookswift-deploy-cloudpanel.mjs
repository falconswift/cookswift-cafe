/**
 * Deploy Cafe Cook Swift demo app on CloudPanel Node site (port 3456).
 * Uses Flame 9 Postgres/GoTrue; separate demo shop id in env.
 *
 * .env.local:
 *   DEPLOY_HOST, DEPLOY_PASS (flame9 deploy user for git + shared docker .env)
 *   CAFECOOK_SSH_USER (default falconswift-cafecookswift)
 *   CAFECOOK_SSH_PASS (CloudPanel site user password)
 *   CAFECOOK_DEMO_SHOP_ID (from bootstrap output)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "ssh2";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const domain = "cafecookswift.falconswift.online";
const appPort = "3456";

function load(k) {
  for (const n of [".env.local", ".env"]) {
    const p = path.join(root, n);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.trim().match(new RegExp(`^${k}=(.*)$`));
      if (m) return m[1].trim().replace(/^["']|["']$/g, "");
    }
  }
  return process.env[k] ?? "";
}

const host = load("DEPLOY_HOST") || "31.97.215.18";
const cafUser = load("CAFECOOK_SSH_USER") || "falconswift-cafecookswift";
const cafPass = load("CAFECOOK_SSH_PASS") || load("DEPLOY_PASS");
const demoShop = load("CAFECOOK_DEMO_SHOP_ID");

if (!cafPass) {
  console.error("Set CAFECOOK_SSH_PASS or DEPLOY_PASS");
  process.exit(1);
}
if (!demoShop) {
  console.error("Run scripts/cafecookswift-bootstrap-demo.mjs first — set CAFECOOK_DEMO_SHOP_ID in .env.local");
  process.exit(1);
}

const appDir = `/home/${cafUser}/htdocs/${domain}`;
const flameEnv = "/home/falconswift-flame9/flame9-src/docker/.env";

const remote = `set -e
mkdir -p ${appDir}
if [ ! -d ${appDir}/.git ]; then
  git clone --depth 1 -b main https://github.com/ahmad17676/flame9.git ${appDir}
else
  cd ${appDir} && git fetch origin main && git reset --hard origin/main
fi
cd ${appDir}
set -a
source ${flameEnv}
set +a
cat > .env.production.local <<EOF
NEXT_PUBLIC_BRAND=cafecookswift
NEXT_PUBLIC_DEMO_SITE=true
NEXT_PUBLIC_PERMANENT_LICENSE=true
NEXT_PUBLIC_USE_LOCAL_SQLITE=false
NEXT_PUBLIC_USE_MOCK=false
NEXT_PUBLIC_SUPABASE_URL=https://flame9.falconswift.online/supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY=\${ANON_KEY}
NEXT_PUBLIC_PUBLIC_MENU_SHOP_ID=${demoShop}
PUBLIC_MENU_SHOP_ID=${demoShop}
SUPABASE_SERVICE_ROLE_KEY=\${SERVICE_ROLE_KEY}
DATABASE_URL=\${DATABASE_URL}
PORT=${appPort}
HOSTNAME=127.0.0.1
EOF
npm ci
npm run build
if command -v pm2 >/dev/null; then
  pm2 delete cafecookswift 2>/dev/null || true
  pm2 start npm --name cafecookswift -- start -- -p ${appPort}
  pm2 save
else
  nohup npm start -- -p ${appPort} > ${appDir}/app.log 2>&1 &
fi
echo DEPLOY_OK ${appDir}
`;

const c = new Client();
c.on("ready", () => {
  console.log(`SSH ${cafUser}@${host} — build may take several minutes…`);
  c.exec(remote, (err, s) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    s.on("data", (d) => process.stdout.write(d));
    s.stderr.on("data", (d) => process.stderr.write(d));
    s.on("close", (code) => process.exit(code ?? 0));
  });
});
c.connect({ host, username: cafUser, password: cafPass, readyTimeout: 120000 });