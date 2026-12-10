"use client";

import { useState } from "react";
import Link from "next/link";

export default function ForgotForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } finally {
      setSent(true);
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <h1>Reset your password</h1>
        {sent ? (
          <>
            <p className="muted">
              If an account exists for that email, a reset link is on its way.
              Check your inbox (and spam folder).
            </p>
            <p className="switch">
              <Link href="/login">Back to log in</Link>
            </p>
          </>
        ) : (
          <>
            <p className="muted">
              Enter your email and we will send you a reset link.
            </p>
            <form onSubmit={handleSubmit}>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <button type="submit" className="btn primary" disabled={loading}>
                {loading ? "Sending…" : "Send reset link"}
              </button>
            </form>
            <p className="switch">
              <Link href="/login">Back to log in</Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
