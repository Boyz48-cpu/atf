import { db } from "@/lib/db";

type Ctx = { params: Promise<{ token: string }> };

/** Public read-only data for a shared list (no auth required). */
export async function GET(_request: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const database = await db();

  const listResult = await database.execute({
    sql: "SELECT id, name, created_at FROM lists WHERE share_token = ?",
    args: [token],
  });
  const list = listResult.rows[0] as unknown as
    | { id: string; name: string; created_at: string }
    | undefined;
  if (!list) {
    return Response.json({ error: "Shared list not found" }, { status: 404 });
  }

  const itemsResult = await database.execute({
    sql: "SELECT id, text, done, due_date, position, created_at FROM items WHERE list_id = ? ORDER BY done ASC, position ASC",
    args: [list.id],
  });

  return Response.json({ list, items: itemsResult.rows });
}
