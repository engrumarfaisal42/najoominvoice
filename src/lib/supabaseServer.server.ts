import { createClient } from "@supabase/supabase-js";

// Server-only Supabase client. Row-level security decides access from the
// x-session-token header, so the publishable key is enough here.
export function createSessionClient(sessionToken?: string) {
  const url = process.env["SUPABASE_URL"] ?? import.meta.env.VITE_SUPABASE_URL;
  const key =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ??
    process.env["SUPABASE_ANON_KEY"] ??
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Backend connection is not configured");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: sessionToken ? { "x-session-token": sessionToken } : {} },
  });
}
