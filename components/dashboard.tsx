"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ThemeToggle from "@/components/theme-toggle";

type ListRow = {
  id: string;
  name: string;
  open_count: number;
  total_count: number;
};

export default function Dashboard({ email }: { email: string }) {
  const router = useRouter();
  const [lists, setLists] = useState<ListRow[] | null>(null);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/lists");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (!cancelled) setLists(data.lists ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [router, reloadKey]);

  function load() {
    setReloadKey((k) => k + 1);
  }

  async function createList(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not create list");
      return;
    }
    setNewName("");
    load();
  }

  async function renameList(id: string) {
    const res = await fetch(`/api/lists/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName }),
    });
    if (res.ok) {
      setEditingId(null);
      load();
    }
  }

  async function deleteList(id: string) {
    const res = await fetch(`/api/lists/${id}`, { method: "DELETE" });
    if (res.ok) {
      setConfirmDeleteId(null);
      load();
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>My lists</h1>
        <div className="user-box">
          <span className="muted">{email}</span>
          <ThemeToggle />
          <button className="btn ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <form className="create-row" onSubmit={createList}>
        <input
          type="text"
          placeholder="New list name…"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={100}
          aria-label="New list name"
        />
        <button type="submit" className="btn primary" disabled={!newName.trim()}>
          Create list
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {lists === null ? (
        <p className="muted">Loading…</p>
      ) : lists.length === 0 ? (
        <p className="muted empty">
          No lists yet. Create your first one above.
        </p>
      ) : (
        <ul className="list-rows">
          {lists.map((list) => (
            <li key={list.id} className="list-row">
              {editingId === list.id ? (
                <>
                  <input
                    className="rename-input"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") renameList(list.id);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    autoFocus
                    aria-label="Rename list"
                  />
                  <button
                    className="btn small primary"
                    onClick={() => renameList(list.id)}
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
              ) : confirmDeleteId === list.id ? (
                <>
                  <span className="confirm-text">
                    Delete “{list.name}” and all its items?
                  </span>
                  <button
                    className="btn small danger"
                    onClick={() => deleteList(list.id)}
                  >
                    Yes, delete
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
                  <Link href={`/lists/${list.id}`} className="list-name">
                    {list.name}
                  </Link>
                  <span className="muted count">
                    {list.open_count} open · {list.total_count} total
                  </span>
                  <span className="row-actions">
                    <button
                      className="btn small ghost"
                      onClick={() => {
                        setEditingId(list.id);
                        setEditName(list.name);
                      }}
                    >
                      Rename
                    </button>
                    <button
                      className="btn small ghost danger-text"
                      onClick={() => setConfirmDeleteId(list.id)}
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
