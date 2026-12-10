import { createHash } from "crypto";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { token, password } = (body ?? {}) as {
    token?: unknown;
    password?: unknown;
  };

  if (typeof token !== "string" || !token) {
    return Response.json({ error: "Reset token is required" }, { status: 400 });
  }
  if (typeof password !== "string" || password.length < 8) {
    return Response.json(
      { error: "Password must be at least 8 characters" },
      { status: 400 },
    );
  }

  const database = await db();
  const reset = await database.execute({
    sql: "SELECT email, expires_at, used FROM password_resets WHERE token_hash = ?",
    args: [hashToken(token)],
  });
  const row = reset.rows[0] as unknown as
    | { email: string; expires_at: string; used: number }
    | undefined;

  if (
    !row ||
    row.used ||
    new Date(row.expires_at).getTime() < Date.now()
  ) {
    return Response.json(
      { error: "This reset link is invalid or has expired" },
      { status: 400 },
    );
  }

  const passwordHash = await hashPassword(password);
  await database.execute({
    sql: "UPDATE users SET password_hash = ? WHERE email = ?",
    args: [passwordHash, row.email],
  });
  await database.execute({
    sql: "UPDATE password_resets SET used = 1 WHERE token_hash = ?",
    args: [hashToken(token)],
  });

  return Response.json({ ok: true });
}
