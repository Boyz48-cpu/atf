import { notFound } from "next/navigation";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export default async function SharedListPage({ params }: Props) {
  const { token } = await params;
  const database = await db();

  const listResult = await database.execute({
    sql: "SELECT id, name, created_at FROM lists WHERE share_token = ?",
    args: [token],
  });
  const list = listResult.rows[0] as unknown as
    | { id: string; name: string; created_at: string }
    | undefined;
  if (!list) notFound();

  const itemsResult = await database.execute({
    sql: "SELECT id, text, done, due_date FROM items WHERE list_id = ? ORDER BY done ASC, position ASC",
    args: [list.id],
  });
  const items = itemsResult.rows as unknown as {
    id: string;
    text: string;
    done: number;
    due_date: string | null;
  }[];

  const today = todayStr();
  const openCount = items.filter((i) => !i.done).length;

  return (
    <main className="app">
      <header className="app-header">
        <div>
          <p className="muted back-link">Shared list (read-only)</p>
          <h1>{list.name}</h1>
          <p className="muted">
            {openCount} open · {items.length} total
          </p>
        </div>
      </header>

      {items.length === 0 ? (
        <p className="muted empty">This list has no items.</p>
      ) : (
        <ul className="items">
          {items.map((item) => {
            const overdue =
              !item.done && !!item.due_date && item.due_date < today;
            return (
              <li
                key={item.id}
                className={`item ${item.done ? "done" : ""} ${overdue ? "overdue" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={!!item.done}
                  disabled
                  aria-label="Done"
                />
                <span className="item-text">
                  {item.text}
                  {item.due_date && (
                    <span className={`due-badge ${overdue ? "overdue" : ""}`}>
                      {overdue ? "Overdue · " : "Due "}
                      {new Date(`${item.due_date}T00:00:00`).toLocaleDateString(
                        undefined,
                        { month: "short", day: "numeric", year: "numeric" },
                      )}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
