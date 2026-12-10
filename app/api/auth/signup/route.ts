import { db } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid request body", 400);
  }

  const { email, password } = (body ?? {}) as {
    email?: unknown;
    password?: unknown;
  };

  if (typeof email !== "string" || !email.trim()) {
    return jsonError("Email or username is required", 400);
  }
  if (typeof password !== "string" || !password) {
    return jsonError("Password is required", 400);
  }
  if (password.length < 8) {
    return jsonError("Password must be at least 8 characters", 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail.length > 100) {
    return jsonError("Email or username is too long", 400);
  }

  const database = await db();

  const existing = await database.execute({
    sql: "SELECT id FROM users WHERE email = ?",
    args: [normalizedEmail],
  });
  if (existing.rows.length > 0) {
    return jsonError("An account with that email already exists", 409);
  }

  const passwordHash = await hashPassword(password);
  const id = crypto.randomUUID();

  try {
    await database.execute({
      sql: "INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)",
      args: [id, normalizedEmail, passwordHash],
    });
  } catch {
    return jsonError("An account with that email already exists", 409);
  }

  await createSession({ id, email: normalizedEmail });
  return Response.json({ user: { id, email: normalizedEmail } }, { status: 201 });
}
