import { db } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";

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

  const normalizedEmail = email.trim().toLowerCase();
  const database = await db();

  const result = await database.execute({
    sql: "SELECT id, email, password_hash FROM users WHERE email = ?",
    args: [normalizedEmail],
  });
  const user = result.rows[0] as unknown as
    | { id: string; email: string; password_hash: string }
    | undefined;

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return jsonError("Incorrect email or password", 401);
  }

  await createSession({ id: user.id, email: user.email });
  return Response.json({ user: { id: user.id, email: user.email } });
}
