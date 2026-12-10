import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

async function ownsList(userId: string, listId: string): Promise<boolean> {
  const database = await db();
  const result = await database.execute({
    sql: "SELECT id FROM lists WHERE id = ? AND user_id = ?",
    args: [listId, userId],
  });
  return result.rows.length > 0;
}

const ITEM_SELECT =
  "SELECT id, text, done, due_date, position, created_at FROM items WHERE list_id = ? ORDER BY done ASC, position ASC";

function validDueDate(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  return undefined; // invalid
}

export async function GET(_request: Request, ctx: Ctx) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  if (!(await ownsList(user.id, id))) {
    return Response.json({ error: "List not found" }, { status: 404 });
  }

  const database = await db();
  const result = await database.execute({
    sql: ITEM_SELECT,
    args: [id],
  });
  return Response.json({ items: result.rows });
}

export async function POST(request: Request, ctx: Ctx) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  if (!(await ownsList(user.id, id))) {
    return Response.json({ error: "List not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { text, due_date } = (body ?? {}) as {
    text?: unknown;
    due_date?: unknown;
  };
  if (typeof text !== "string" || !text.trim()) {
    return Response.json({ error: "Item text is required" }, { status: 400 });
  }
  const trimmed = text.trim().slice(0, 500);

  const dueDate = validDueDate(due_date);
  if (dueDate === undefined) {
    return Response.json({ error: "Invalid due date" }, { status: 400 });
  }

  const database = await db();
  const itemId = crypto.randomUUID();
  await database.execute({
    sql: `INSERT INTO items (id, list_id, text, due_date, position)
          VALUES (?, ?, ?, ?,
            (SELECT COALESCE(MAX(position), 0) + 1 FROM items WHERE list_id = ?))`,
    args: [itemId, id, trimmed, dueDate, id],
  });

  const created = await database.execute({
    sql: "SELECT id, text, done, due_date, position, created_at FROM items WHERE id = ?",
    args: [itemId],
  });
  return Response.json({ item: created.rows[0] }, { status: 201 });
}

/** DELETE /api/lists/:id/items — clears all completed items in the list. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  if (!(await ownsList(user.id, id))) {
    return Response.json({ error: "List not found" }, { status: 404 });
  }

  const database = await db();
  await database.execute({
    sql: "DELETE FROM items WHERE list_id = ? AND done = 1",
    args: [id],
  });
  return Response.json({ ok: true });
}
