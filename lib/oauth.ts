import { SignJWT, jwtVerify } from "jose";
import { secretKey } from "@/lib/auth";

export type OAuthProvider = "github" | "google";

export const OAUTH_STATE_COOKIE = "oauth_state";

export function providerCredentials(
  provider: OAuthProvider,
): { clientId: string; clientSecret: string } | null {
  const clientId =
    provider === "github"
      ? process.env.GITHUB_CLIENT_ID
      : process.env.GOOGLE_CLIENT_ID;
  const clientSecret =
    provider === "github"
      ? process.env.GITHUB_CLIENT_SECRET
      : process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function providerEnabled(provider: OAuthProvider): boolean {
  return providerCredentials(provider) !== null;
}

export async function createOAuthState(provider: OAuthProvider): Promise<string> {
  return new SignJWT({ provider, nonce: crypto.randomUUID() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(secretKey());
}

export async function verifyOAuthState(
  token: string,
  provider: OAuthProvider,
): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return payload.provider === provider;
  } catch {
    return false;
  }
}

export function oauthRedirectUri(
  provider: OAuthProvider,
  origin: string,
): string {
  return `${origin}/api/auth/oauth/${provider}/callback`;
}

/** Exchanges a GitHub OAuth code for the user's primary verified email. */
export async function githubUserFromCode(
  code: string,
  redirectUri: string,
): Promise<{ email: string } | null> {
  const creds = providerCredentials("github");
  if (!creds) return null;

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });
  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) return null;

  const headers = {
    Authorization: `Bearer ${tokenData.access_token}`,
    "User-Agent": "todo-app",
    Accept: "application/vnd.github+json",
  };

  const userRes = await fetch("https://api.github.com/user", { headers });
  const ghUser = (await userRes.json()) as {
    id?: number;
    login?: string;
    email?: string | null;
  };
  if (!ghUser.id) return null;

  let email = ghUser.email ?? null;
  if (!email) {
    const emailsRes = await fetch("https://api.github.com/user/emails", {
      headers,
    });
    const emails = (await emailsRes.json()) as {
      email: string;
      primary: boolean;
      verified: boolean;
    }[];
    const primary =
      emails.find((e) => e.primary && e.verified) ??
      emails.find((e) => e.verified) ??
      emails[0];
    email = primary?.email ?? null;
  }
  if (!email) {
    email = `${ghUser.id}+${ghUser.login ?? "user"}@users.noreply.github.com`;
  }
  return { email: email.toLowerCase() };
}

/** Exchanges a Google OAuth code for the user's email. */
export async function googleUserFromCode(
  code: string,
  redirectUri: string,
): Promise<{ email: string } | null> {
  const creds = providerCredentials("google");
  if (!creds) return null;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const tokenData = (await tokenRes.json()) as { id_token?: string };
  if (!tokenData.id_token) return null;

  try {
    const payloadPart = tokenData.id_token.split(".")[1];
    const payload = JSON.parse(
      Buffer.from(payloadPart, "base64url").toString("utf8"),
    ) as { email?: string; email_verified?: boolean };
    if (!payload.email) return null;
    return { email: payload.email.toLowerCase() };
  } catch {
    return null;
  }
}
