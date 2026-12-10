import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

async function ownedListId(userId: string, listId: string) {
  const database = await db();
  const result = await database.execute({
    sql: "SELECT id FROM lists WHERE id = ? AND user_id = ?",
    args: [listId, userId],
  });
  return result.rows.length > 0 ? listId : null;
}

export async function GET(_request: Request, ctx: Ctx) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  const database = await db();
  const list = await database.execute({
    sql: `SELECT l.id, l.name, l.share_token, l.created_at,
             (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id AND i.done = 0) AS open_count,
             (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id) AS total_count
           FROM lists l WHERE l.id = ? AND l.user_id = ?`,
    args: [id, user.id],
  });
  if (list.rows.length === 0) {
    return Response.json({ error: "List not found" }, { status: 404 });
  }
  return Response.json({ list: list.rows[0] });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  if (!(await ownedListId(user.id, id))) {
    return Response.json({ error: "List not found" }, { status: 404 });
  }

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
  await database.execute({
    sql: "UPDATE lists SET name = ? WHERE id = ? AND user_id = ?",
    args: [trimmed, id, user.id],
  });
  return Response.json({ list: { id, name: trimmed } });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  if (!(await ownedListId(user.id, id))) {
    return Response.json({ error: "List not found" }, { status: 404 });
  }

  const database = await db();
  await database.execute({
    sql: "DELETE FROM items WHERE list_id = ?",
    args: [id],
  });
  await database.execute({
    sql: "DELETE FROM lists WHERE id = ? AND user_id = ?",
    args: [id, user.id],
  });
  return Response.json({ ok: true });
}
