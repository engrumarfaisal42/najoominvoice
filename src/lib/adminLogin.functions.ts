import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createSessionClient } from "./supabaseServer.server";

const InputSchema = z.object({
  username: z.string().max(200),
  password: z.string().max(200),
});

type AdminLoginResult =
  | { session_token: string; expires_at: string; error: null }
  | { session_token: null; expires_at: null; error: string };

const fail = (error: string): AdminLoginResult => ({ session_token: null, expires_at: null, error });

export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }): Promise<AdminLoginResult> => {
    const ADMIN_USERNAME = process.env["ADMIN_USERNAME"];
    const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"];

    if (!ADMIN_USERNAME || !ADMIN_PASSWORD) {
      console.error("Admin credentials not configured");
      return fail("Server configuration error");
    }

    const u = data.username.trim();
    const p = data.password.trim();
    if (!u || !p) return fail("Username and password are required");

    if (u !== ADMIN_USERNAME.trim() || p !== ADMIN_PASSWORD.trim()) {
      return fail("Invalid credentials");
    }

    const sessionToken = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const supabase = createSessionClient();
    const { error: insertError } = await supabase.from("admin_session").insert({
      session_token: sessionToken,
      expires_at: expiresAt.toISOString(),
    });

    if (insertError) {
      console.error("Failed to create session:", insertError);
      return fail("Failed to create session");
    }

    return { session_token: sessionToken, expires_at: expiresAt.toISOString(), error: null };
  });
