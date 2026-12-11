"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Mode = "login" | "signup";
type Providers = { github: boolean; google: boolean };

export default function AuthForm({
  mode,
  providers = { github: false, google: false },
}: {
  mode: Mode;
  providers?: Providers;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isLogin = mode === "login";
  const hasOAuth = providers.github || providers.google;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <h1>{isLogin ? "Log in" : "Create your account"}</h1>
        <p className="muted">
          {isLogin ? "Welcome back." : "Sign up to start making lists."}
        </p>
        {hasOAuth && (
          <>
            <div className="oauth-buttons">
              {providers.github && (
                // eslint-disable-next-line @next/next/no-html-link-for-pages
                <a className="btn oauth" href="/api/auth/oauth/github">
                  Continue with GitHub
                </a>
              )}
              {providers.google && (
                // eslint-disable-next-line @next/next/no-html-link-for-pages
                <a className="btn oauth" href="/api/auth/oauth/google">
                  Continue with Google
                </a>
              )}
            </div>
            <div className="divider">
              <span>or</span>
            </div>
          </>
        )}
        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Email or username</label>
          <input
            id="email"
            type="text"
            placeholder="you@example.com"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            placeholder={isLogin ? "Your password" : "At least 8 characters"}
            autoComplete={isLogin ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={isLogin ? undefined : 8}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? "Please wait…" : isLogin ? "Log in" : "Sign up"}
          </button>
        </form>
        {isLogin && (
          <p className="switch">
            <Link href="/forgot-password">Forgot password?</Link>
          </p>
        )}
        {isLogin && (
          <div className="demo-box">
            <p className="demo-title">Demo account</p>
            <p>
              Email: <code>judge@test.com</code>
            </p>
            <p>
              Password: <code>password123</code>
            </p>
          </div>
        )}
        <p className="muted switch">
          {isLogin ? "No account? " : "Already have an account? "}
          <Link href={isLogin ? "/signup" : "/login"}>
            {isLogin ? "Sign up" : "Log in"}
          </Link>
        </p>
      </div>
    </main>
  );
}
