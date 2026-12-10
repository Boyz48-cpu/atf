# Todo — a simple to-do list web app

A minimal todo app with user accounts: sign up, create lists, add/edit/toggle/delete/reorder items, due dates, sharing, and dark mode. All data is stored server-side per user.

## Stack

- **Next.js 16** (App Router, TypeScript) — pages + API route handlers
- **Turso / libSQL** (`@libsql/client`) — database (SQLite-compatible)
- **bcryptjs** — password hashing
- **jose** — signed JWT session cookie (httpOnly, 30 days)
- Plain CSS — responsive layout, dark mode, no UI framework
- **GitHub Actions** — CI runs lint + build on every push/PR

## Features

- Email-or-username signup / login / logout with clear error messages
- **Password reset by email** (Resend) — `/forgot-password` → emailed link → `/reset-password`; tokens are hashed, single-use, 1-hour expiry
- **OAuth sign-in** with GitHub and/or Google — buttons appear automatically when `GITHUB_CLIENT_ID/SECRET` or `GOOGLE_CLIENT_ID/SECRET` are set; OAuth users are matched/created by email
- Session persists across refreshes via httpOnly cookie
- Signed-out visitors are redirected to `/login`; all API routes return 401
- Create, rename, delete lists (with inline confirmation); per-list open-item counts
- Add, edit, mark done/not-done, delete items; done items are struck through and sorted to the bottom
- **Filters:** All / Open / Done views and a "Clear completed" button
- **Due dates:** optional per item; overdue open items are highlighted in red
- **Drag and drop:** reorder items within a list
- **Sharing:** each list has a copyable read-only link (`/share/<token>`)
- **Dark mode:** toggle in the header, persisted in localStorage
- Every query is scoped to the logged-in user — users cannot read or modify each other's data
- Passwords are bcrypt-hashed; secrets live in environment variables only

## Local development

Requirements: Node.js 18+ and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no environment variables set, the app uses a local SQLite file (`./todo.db`) — no external services needed.

Optional: copy `.env.example` to `.env.local` and fill in any values you need — `SESSION_SECRET`, Turso credentials, OAuth client IDs/secrets, and `RESEND_API_KEY` for real password-reset emails (without it, reset links are only logged to the server console).

## Deployment (Vercel + Turso)

1. **Database:** create a free Turso database and copy its credentials:
   - Install the CLI: `npm i -g turso`, then `turso auth login` and `turso db create todo-app`
   - Or use the Turso dashboard (turso.tech) → create a database → copy the URL and auth token
2. **Vercel:** import this repo in Vercel (or run `npx vercel`). In **Project → Settings → Environment Variables**, add:
   - `TURSO_DATABASE_URL` = your Turso database URL (looks like `libsql://<db>-<org>.turso.io`)
   - `TURSO_AUTH_TOKEN` = your Turso auth token
   - `SESSION_SECRET` = a long random string (e.g. `openssl rand -hex 32`)
   Apply them to Production (and Preview if desired), then **redeploy**.
3. Tables and migrations run automatically on first request — no manual DB setup needed.
4. All traffic is HTTPS via the `*.vercel.app` domain.

> **Note:** the app fails fast with a clear error if these env vars are missing in production — check the Vercel function logs if the deployed site errors.

## API overview

| Method | Route | Purpose |
| ------ | ----- | ------- |
| POST | `/api/auth/signup` | Create account + session |
| POST | `/api/auth/login` | Log in + session |
| POST | `/api/auth/logout` | Clear session |
| GET  | `/api/auth/me` | Current user |
| GET/POST | `/api/lists` | List / create lists |
| GET/PATCH/DELETE | `/api/lists/:id` | List detail / rename / delete |
| GET/POST/DELETE | `/api/lists/:id/items` | List / add items / clear completed |
| POST | `/api/lists/:id/items/reorder` | Persist drag-and-drop order |
| PATCH/DELETE | `/api/items/:id` | Edit / toggle / due date / delete item |
| GET  | `/api/share/:token` | Public read-only shared list data |

## Known issues

- Drag-and-drop uses HTML5 drag events (mouse/touch); no keyboard reordering yet.
- No password reset / OAuth yet (requires an email provider / OAuth app).
- Shared links are unguessable tokens but cannot be revoked individually.
- OAuth buttons only render when the corresponding env vars are configured; without `RESEND_API_KEY`, password-reset links are logged server-side instead of emailed.
