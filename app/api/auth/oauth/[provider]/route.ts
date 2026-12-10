import { cookies } from "next/headers";
import {
  OAUTH_STATE_COOKIE,
  createOAuthState,
  oauthRedirectUri,
  providerCredentials,
  type OAuthProvider,
} from "@/lib/oauth";

type Ctx = { params: Promise<{ provider: string }> };

const PROVIDER_URLS: Record<OAuthProvider, string> = {
  github: "https://github.com/login/oauth/authorize",
  google: "https://accounts.google.com/o/oauth2/v2/auth",
};

export async function GET(request: Request, ctx: Ctx) {
  const { provider } = await ctx.params;
  if (provider !== "github" && provider !== "google") {
    return Response.json({ error: "Unknown provider" }, { status: 404 });
  }
  const creds = providerCredentials(provider);
  if (!creds) {
    return Response.json(
      { error: `${provider} sign-in is not configured` },
      { status: 404 },
    );
  }

  const url = new URL(request.url);
  const redirectUri = oauthRedirectUri(provider, url.origin);
  const state = await createOAuthState(provider);

  const authUrl = new URL(PROVIDER_URLS[provider]);
  authUrl.searchParams.set("client_id", creds.clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("state", state);
  if (provider === "github") {
    authUrl.searchParams.set("scope", "read:user user:email");
  } else {
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("access_type", "online");
  }

  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });

  return Response.redirect(authUrl.toString(), 302);
}
