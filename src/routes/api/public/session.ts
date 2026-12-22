import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { createAdminSession } from "@/lib/adminLogin.server";
import { apiDelete, apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { sessionDb } from "@/lib/mobileDb.server";
import { bearerToken } from "@/lib/supabase-auth-api.server";

export const Route = createFileRoute("/api/public/session")({
  server: {
    handlers: apiHandlers(
      // Open by design: this is the sign-in itself, and it answers only to the shop's own username and password.
      apiPost({
        name: "signIn",
        public: true,
        input: z.object({ username: z.string().trim().min(1).max(200), password: z.string().min(1).max(200) }),
        output: z.object({ sessionToken: z.string(), expiresAt: z.iso.datetime({ offset: true }) }),
        handler: async ({ input }) => {
          const result = await createAdminSession(input.username, input.password);
          if (result.error !== null) {
            throw apiError(result.error === "Invalid credentials" ? 401 : 500, result.error);
          }
          return { sessionToken: result.session_token, expiresAt: result.expires_at };
        },
      }),
      apiDelete({
        name: "signOut",
        output: z.object({ ok: z.boolean() }),
        handler: async ({ request }) => {
          const token = bearerToken(request);
          const { error } = await sessionDb(request).from("admin_session").delete().eq("session_token", token ?? "");
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
