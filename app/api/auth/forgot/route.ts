import { createHash, randomUUID } from "crypto";
import { db } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/email";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request: Request) {
  // Always return ok — don't reveal whether the email exists.
  const ok = () => Response.json({ ok: true });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return ok();
  }

  const { email } = (body ?? {}) as { email?: unknown };
  if (typeof email !== "string" || !email.trim()) return ok();

  const normalized = email.trim().toLowerCase();
  const database = await db();

  const user = await database.execute({
    sql: "SELECT id FROM users WHERE email = ?",
    args: [normalized],
  });
  if (user.rows.length === 0) return ok();

  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await database.execute({
    sql: "INSERT INTO password_resets (token_hash, email, expires_at) VALUES (?, ?, ?)",
    args: [hashToken(token), normalized, expiresAt],
  });

  const origin = new URL(request.url).origin;
  const link = `${origin}/reset-password?token=${token}`;
  await sendPasswordResetEmail(normalized, link);

  return ok();
}
