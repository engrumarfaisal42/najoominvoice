export type AdminLoginResult =
  | { session_token: string; expires_at: string; error: null }
  | { session_token: null; expires_at: null; error: string };

const fail = (error: string): AdminLoginResult => ({ session_token: null, expires_at: null, error });

// Checks the single admin's username and password, then opens a 30-day session row.
// Shared by the web sign-in server function and the phone's sign-in route.
export async function createAdminSession(username: string, password: string): Promise<AdminLoginResult> {
  const ADMIN_USERNAME = process.env["ADMIN_USERNAME"];
  const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"];

  if (!ADMIN_USERNAME || !ADMIN_PASSWORD) {
    console.error("Admin credentials not configured");
    return fail("Server configuration error");
  }

  const u = username.trim();
  const p = password.trim();
  if (!u || !p) return fail("Username and password are required");

  if (u !== ADMIN_USERNAME.trim() || p !== ADMIN_PASSWORD.trim()) {
    return fail("Invalid credentials");
  }

  const sessionToken = crypto.randomUUID();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  // Only the server may open a session: the database refuses session rows from any other caller.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error: insertError } = await supabaseAdmin.from("admin_session").insert({
    session_token: sessionToken,
    expires_at: expiresAt.toISOString(),
  });

  if (insertError) {
    console.error("Failed to create session:", insertError);
    return fail("Failed to create session");
  }

  return { session_token: sessionToken, expires_at: expiresAt.toISOString(), error: null };
}
