// The phone app signs in with the shop's single admin login, not with per-user accounts: its bearer token is the
// admin session token, checked here against the admin_session table (the same check the web app relies on).
import { createSessionClient } from "./supabaseServer.server";

export const ADMIN_USER_ID = "admin";

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("Authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim() || null;
}

export async function authenticateApiRequest(request: Request, allowAnonymous: boolean) {
  // Row-level security reads the session from the x-session-token header, so no data token is handed on.
  const anonymous = { userId: null, getDataAccessToken: async () => null };
  const token = bearerToken(request);
  if (!token || token.length > 200) return allowAnonymous ? anonymous : null;
  const db = createSessionClient(token);
  const { data, error } = await db
    .from("admin_session")
    .select("id")
    .eq("session_token", token)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  if (!data) return allowAnonymous ? anonymous : null;
  return { userId: ADMIN_USER_ID, getDataAccessToken: async () => null };
}
