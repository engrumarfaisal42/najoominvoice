
## Architecture
- The app runs on TanStack Start (file routes in `src/routes/`, Tailwind v4 tokens in `src/styles.css`); why: required for the mobile app and migrated from Vite + React Router.
- Server logic lives in `src/lib/*.functions.ts` server functions, not Supabase edge functions; why: one runtime, type-checked calls.
- Server functions reach the database with the publishable key plus the `x-session-token` header (`src/lib/supabaseServer.server.ts`); why: access is decided by the admin-session RLS policies, no service-role key needed.
- AI calls go through `@lovable.dev/ai-gateway` inside server functions; why: typed model contracts and managed auth.
