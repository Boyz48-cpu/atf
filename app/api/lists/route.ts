import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function GET() {
  const user = await requireApiUser();
  if (user instanceof Response) return user;

  const database = await db();
  const result = await database.execute({
    sql: `SELECT l.id, l.name, l.created_at,
             (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id AND i.done = 0) AS open_count,
             (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id) AS total_count
           FROM lists l
           WHERE l.user_id = ?
           ORDER BY l.created_at DESC`,
    args: [user.id],
  });

  return Response.json({ lists: result.rows });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { name } = (body ?? {}) as { name?: unknown };
  if (typeof name !== "string" || !name.trim()) {
    return Response.json({ error: "List name is required" }, { status: 400 });
  }
  const trimmed = name.trim().slice(0, 100);

  const database = await db();
  const id = crypto.randomUUID();
  const shareToken = crypto.randomUUID();
  await database.execute({
    sql: "INSERT INTO lists (id, user_id, name, share_token) VALUES (?, ?, ?, ?)",
    args: [id, user.id, trimmed, shareToken],
  });

  return Response.json(
    {
      list: {
        id,
        name: trimmed,
        share_token: shareToken,
        open_count: 0,
        total_count: 0,
      },
    },
    { status: 201 },
  );
}
