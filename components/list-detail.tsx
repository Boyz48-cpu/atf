"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ThemeToggle from "@/components/theme-toggle";

type Item = {
  id: string;
  text: string;
  done: number;
  due_date: string | null;
  position: number;
  created_at: string;
};

type ListInfo = {
  name: string;
  share_token: string;
};

type Filter = "all" | "open" | "done";

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function isOverdue(item: Item): boolean {
  return (
    !item.done && !!item.due_date && item.due_date < todayStr()
  );
}

function formatDue(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ListDetail({ listId }: { listId: string }) {
  const router = useRouter();
  const [list, setList] = useState<ListInfo | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [newText, setNewText] = useState("");
  const [newDue, setNewDue] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editDue, setEditDue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [listRes, itemsRes] = await Promise.all([
        fetch(`/api/lists/${listId}`),
        fetch(`/api/lists/${listId}/items`),
      ]);
      if (listRes.status === 401 || itemsRes.status === 401) {
        router.push("/login");
        return;
      }
      if (listRes.status === 404 || itemsRes.status === 404) {
        if (!cancelled) {
          setError("This list does not exist or you do not have access to it.");
          setItems([]);
        }
        return;
      }
      const listData = await listRes.json();
      const itemsData = await itemsRes.json();
      if (!cancelled) {
        setList(listData.list);
        setItems(itemsData.items ?? []);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [listId, router, reloadKey]);

  function load() {
    setReloadKey((k) => k + 1);
  }

  const allItems = items ?? [];
  const openCount = allItems.filter((i) => !i.done).length;
  const doneCount = allItems.length - openCount;
  const visibleItems = allItems.filter((i) =>
    filter === "all" ? true : filter === "open" ? !i.done : !!i.done,
  );

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newText.trim()) return;
    const res = await fetch(`/api/lists/${listId}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: newText,
        due_date: newDue || null,
      }),
    });
    if (res.ok) {
      setNewText("");
      setNewDue("");
      load();
    }
  }

  async function toggleItem(item: Item) {
    await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done: !item.done }),
    });
    load();
  }

  function startEdit(item: Item) {
    setEditingId(item.id);
    setEditText(item.text);
    setEditDue(item.due_date ?? "");
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/items/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: editText,
        due_date: editDue || null,
      }),
    });
    if (res.ok) {
      setEditingId(null);
      load();
    }
  }

  async function deleteItem(id: string) {
    const res = await fetch(`/api/items/${id}`, { method: "DELETE" });
    if (res.ok) {
      setConfirmDeleteId(null);
      load();
    }
  }

  async function clearCompleted() {
    await fetch(`/api/lists/${listId}/items`, { method: "DELETE" });
    load();
  }

  async function copyShareLink() {
    if (!list?.share_token) return;
    const url = `${window.location.origin}/share/${list.share_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", url);
    }
  }

  function handleDrop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = visibleItems.findIndex((i) => i.id === dragId);
    const to = visibleItems.findIndex((i) => i.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...visibleItems];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    fetch(`/api/lists/${listId}/items/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: next.map((i) => i.id) }),
    }).then((res) => {
      if (res.ok) load();
    });
    setDragId(null);
  }

  return (
    <main className="app">
      <header className="app-header">
        <div>
          <Link href="/" className="back-link">
            ← All lists
          </Link>
          <h1>{list?.name ?? "List"}</h1>
          {items !== null && (
            <p className="muted">
              {openCount} open · {items.length} total
            </p>
          )}
        </div>
        <div className="header-actions">
          {list?.share_token && (
            <button className="btn ghost" onClick={copyShareLink}>
              {copied ? "Copied!" : "Share"}
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <form className="create-row" onSubmit={addItem}>
        <input
          type="text"
          placeholder="Add an item…"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          maxLength={500}
          aria-label="New item"
        />
        <input
          type="date"
          className="due-input"
          value={newDue}
          onChange={(e) => setNewDue(e.target.value)}
          aria-label="Due date (optional)"
        />
        <button type="submit" className="btn primary" disabled={!newText.trim()}>
          Add
        </button>
      </form>

      {items !== null && allItems.length > 0 && (
        <div className="list-toolbar">
          <div className="filters" role="group" aria-label="Filter items">
            {(["all", "open", "done"] as Filter[]).map((f) => (
              <button
                key={f}
                className={`filter-btn ${filter === f ? "active" : ""}`}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
              >
                {f === "all" ? "All" : f === "open" ? "Open" : "Done"}
              </button>
            ))}
          </div>
          {doneCount > 0 && (
            <button className="btn ghost small" onClick={clearCompleted}>
              Clear completed
            </button>
          )}
        </div>
      )}

      {items === null ? (
        <p className="muted">Loading…</p>
      ) : allItems.length === 0 ? (
        <p className="muted empty">No items yet. Add one above.</p>
      ) : visibleItems.length === 0 ? (
        <p className="muted empty">
          {filter === "done" ? "Nothing done yet." : "Nothing open."}
        </p>
      ) : (
        <ul className="items">
          {visibleItems.map((item) => (
            <li
              key={item.id}
              className={`item ${item.done ? "done" : ""} ${isOverdue(item) ? "overdue" : ""} ${dragId === item.id ? "dragging" : ""}`}
              draggable={editingId !== item.id && confirmDeleteId !== item.id}
              onDragStart={() => setDragId(item.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(item.id)}
            >
              <span className="drag-handle" aria-hidden="true">
                ⠿
              </span>
              <input
                type="checkbox"
                checked={!!item.done}
                onChange={() => toggleItem(item)}
                aria-label={item.done ? "Mark as not done" : "Mark as done"}
              />
              {editingId === item.id ? (
                <>
                  <input
                    className="item-edit-input"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveEdit(item.id);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    autoFocus
                    aria-label="Edit item"
                  />
                  <input
                    type="date"
                    className="due-input small"
                    value={editDue}
                    onChange={(e) => setEditDue(e.target.value)}
                    aria-label="Due date"
                  />
                  <button
                    className="btn small primary"
                    onClick={() => saveEdit(item.id)}
                  >
                    Save
                  </button>
                  <button
                    className="btn small ghost"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </button>
                </>
              ) : confirmDeleteId === item.id ? (
                <>
                  <span className="confirm-text">Delete this item?</span>
                  <button
                    className="btn small danger"
                    onClick={() => deleteItem(item.id)}
                  >
                    Delete
                  </button>
                  <button
                    className="btn small ghost"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span
                    className="item-text"
                    onClick={() => startEdit(item)}
                    title="Click to edit"
                  >
                    {item.text}
                    {item.due_date && (
                      <span
                        className={`due-badge ${isOverdue(item) ? "overdue" : ""}`}
                      >
                        {isOverdue(item) ? "Overdue · " : "Due "}
                        {formatDue(item.due_date)}
                      </span>
                    )}
                  </span>
                  <span className="row-actions">
                    <button
                      className="btn small ghost"
                      onClick={() => startEdit(item)}
                    >
                      Edit
                    </button>
                    <button
                      className="btn small ghost danger-text"
                      onClick={() => setConfirmDeleteId(item.id)}
                    >
                      Delete
                    </button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
