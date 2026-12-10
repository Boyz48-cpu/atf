import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

/** Returns the item only if its list belongs to the user. */
async function ownedItem(userId: string, itemId: string) {
  const database = await db();
  const result = await database.execute({
    sql: `SELECT i.id FROM items i
           JOIN lists l ON l.id = i.list_id
           WHERE i.id = ? AND l.user_id = ?`,
    args: [itemId, userId],
  });
  return result.rows.length > 0;
}

function validDueDate(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  return undefined;
}

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  if (!(await ownedItem(user.id, id))) {
    return Response.json({ error: "Item not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { text, done, due_date } = (body ?? {}) as {
    text?: unknown;
    done?: unknown;
    due_date?: unknown;
  };

  const database = await db();

  if (typeof text === "string") {
    const trimmed = text.trim();
    if (!trimmed) {
      return Response.json({ error: "Item text cannot be empty" }, { status: 400 });
    }
    await database.execute({
      sql: "UPDATE items SET text = ? WHERE id = ?",
      args: [trimmed.slice(0, 500), id],
    });
  }

  if (typeof done === "boolean") {
    await database.execute({
      sql: "UPDATE items SET done = ? WHERE id = ?",
      args: [done ? 1 : 0, id],
    });
  }

  if (due_date !== undefined) {
    const dueDate = validDueDate(due_date);
    if (dueDate === undefined) {
      return Response.json({ error: "Invalid due date" }, { status: 400 });
    }
    await database.execute({
      sql: "UPDATE items SET due_date = ? WHERE id = ?",
      args: [dueDate, id],
    });
  }

  const updated = await database.execute({
    sql: "SELECT id, text, done, due_date, position, created_at FROM items WHERE id = ?",
    args: [id],
  });
  return Response.json({ item: updated.rows[0] });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await requireApiUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  if (!(await ownedItem(user.id, id))) {
    return Response.json({ error: "Item not found" }, { status: 404 });
  }

  const database = await db();
  await database.execute({
    sql: "DELETE FROM items WHERE id = ?",
    args: [id],
  });
  return Response.json({ ok: true });
}
