import { createClient, type Client } from "@libsql/client";

let client: Client | null = null;
let schemaReady: Promise<void> | null = null;

function getClient(): Client {
  if (!client) {
    const configuredUrl =
      process.env.TURSO_DATABASE_URL ?? process.env.DATABASE_URL;
    if (!configuredUrl && process.env.NODE_ENV === "production") {
      throw new Error(
        "Database is not configured. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN " +
          "environment variables (e.g. in the Vercel dashboard).",
      );
    }
    const url = configuredUrl ?? "file:./todo.db";
    const authToken =
      process.env.TURSO_AUTH_TOKEN ?? process.env.DATABASE_AUTH_TOKEN;
    client = createClient(
      authToken ? { url, authToken } : { url },
    );
  }
  return client;
}

async function columnExists(
  db: Client,
  table: string,
  column: string,
): Promise<boolean> {
  const res = await db.execute(`PRAGMA table_info(${table})`);
  return res.rows.some((r) => (r as { name?: string }).name === column);
}

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getClient();
      await db.batch([
        `CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `CREATE TABLE IF NOT EXISTS lists (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          share_token TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `CREATE TABLE IF NOT EXISTS items (
          id TEXT PRIMARY KEY,
          list_id TEXT NOT NULL,
          text TEXT NOT NULL,
          done INTEGER NOT NULL DEFAULT 0,
          due_date TEXT,
          position INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `CREATE TABLE IF NOT EXISTS password_resets (
          token_hash TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          used INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_lists_user ON lists(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_items_list ON items(list_id)`,
      ]);

      // Migrations for databases created before these columns existed.
      if (!(await columnExists(db, "items", "due_date"))) {
        await db.execute("ALTER TABLE items ADD COLUMN due_date TEXT");
      }
      if (!(await columnExists(db, "items", "position"))) {
        await db.execute(
          "ALTER TABLE items ADD COLUMN position INTEGER NOT NULL DEFAULT 0",
        );
        await db.execute("UPDATE items SET position = rowid");
      }
      if (!(await columnExists(db, "lists", "share_token"))) {
        await db.execute("ALTER TABLE lists ADD COLUMN share_token TEXT");
      }
      await db.execute(
        "UPDATE lists SET share_token = lower(hex(randomblob(16))) WHERE share_token IS NULL",
      );
      await db.execute(
        "CREATE INDEX IF NOT EXISTS idx_lists_share ON lists(share_token)",
      );
    })();
  }
  return schemaReady;
}

export async function db(): Promise<Client> {
  await ensureSchema();
  return getClient();
}
