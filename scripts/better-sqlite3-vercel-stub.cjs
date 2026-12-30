/**
 * Stand-in on Vercel/serverless — real better-sqlite3 is optional (Electron/local only).
 */
class Database {
  constructor() {
    throw new Error(
      "better-sqlite3 is not available in this environment. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_USE_LOCAL_SQLITE=false.",
    );
  }
}

module.exports = Database;
module.exports.default = Database;