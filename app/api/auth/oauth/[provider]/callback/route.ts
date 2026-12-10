import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import {
  OAUTH_STATE_COOKIE,
  githubUserFromCode,
  googleUserFromCode,
  oauthRedirectUri,
  providerCredentials,
  verifyOAuthState,
  type OAuthProvider,
} from "@/lib/oauth";

type Ctx = { params: Promise<{ provider: string }> };

async function findOrCreateUser(email: string) {
  const database = await db();
  const normalized = email.toLowerCase();
  const existing = await database.execute({
    sql: "SELECT id, email FROM users WHERE email = ?",
    args: [normalized],
  });
  if (existing.rows.length > 0) {
    return existing.rows[0] as unknown as { id: string; email: string };
  }
  const id = crypto.randomUUID();
  await database.execute({
    sql: "INSERT INTO users (id, email, password_hash) VALUES (?, ?, '')",
    args: [id, normalized],
  });
  return { id, email: normalized };
}

export async function GET(request: Request, ctx: Ctx) {
  const { provider } = await ctx.params;
  const url = new URL(request.url);
  const fail = () => Response.redirect(new URL("/login", url.origin), 302);

  if (provider !== "github" && provider !== "google") return fail();
  const oauthProvider = provider as OAuthProvider;
  if (!providerCredentials(oauthProvider)) return fail();

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) return fail();

  const store = await cookies();
  const expectedState = store.get(OAUTH_STATE_COOKIE)?.value;
  store.delete(OAUTH_STATE_COOKIE);
  if (!expectedState || expectedState !== state) return fail();
  if (!(await verifyOAuthState(state, oauthProvider))) return fail();

  const redirectUri = oauthRedirectUri(oauthProvider, url.origin);
  const profile =
    oauthProvider === "github"
      ? await githubUserFromCode(code, redirectUri)
      : await googleUserFromCode(code, redirectUri);
  if (!profile) return fail();

  const user = await findOrCreateUser(profile.email);
  await createSession(user);
  return Response.redirect(new URL("/", url.origin), 302);
}
