import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/lists/:id/items/reorder
 * Body: { orderedIds: string[] } — sets position = index for each id.
 * Every id must belong to the given list.
 */
export async function POST(request: Request, ctx: Ctx) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { orderedIds } = (body ?? {}) as { orderedIds?: unknown };
  if (
    !Array.isArray(orderedIds) ||
    orderedIds.length === 0 ||
    orderedIds.some((x) => typeof x !== "string")
  ) {
    return Response.json({ error: "orderedIds must be a non-empty string array" }, { status: 400 });
  }

  const database = await db();

  const list = await database.execute({
    sql: "SELECT id FROM lists WHERE id = ? AND user_id = ?",
    args: [id, user.id],
  });
  if (list.rows.length === 0) {
    return Response.json({ error: "List not found" }, { status: 404 });
  }

  // Verify every supplied id belongs to this list.
  const placeholders = orderedIds.map(() => "?").join(",");
  const owned = await database.execute({
    sql: `SELECT id FROM items WHERE list_id = ? AND id IN (${placeholders})`,
    args: [id, ...orderedIds],
  });
  if (owned.rows.length !== orderedIds.length) {
    return Response.json({ error: "Invalid item ids" }, { status: 400 });
  }

  const statements = orderedIds.map((itemId, index) => ({
    sql: "UPDATE items SET position = ? WHERE id = ?",
    args: [index, itemId],
  }));
  await database.batch(statements);

  return Response.json({ ok: true });
}
