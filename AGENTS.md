
## Architecture
- The app runs on TanStack Start (file routes in `src/routes/`, Tailwind v4 tokens in `src/styles.css`); why: required for the mobile app and migrated from Vite + React Router.
- Server logic lives in `src/lib/*.functions.ts` server functions, not Supabase edge functions; why: one runtime, type-checked calls.
- Server functions reach the database with the publishable key plus the `x-session-token` header (`src/lib/supabaseServer.server.ts`); why: access is decided by the admin-session RLS policies, no service-role key needed.
- Admin session rows are created only by `createAdminSession` through `supabaseAdmin`, after the password check; why: no policy lets a client insert into `admin_session`, so nobody can mint their own session.
- AI calls go through `@lovable.dev/ai-gateway` inside server functions; why: typed model contracts and managed auth.

## Mobile app
- The iPhone and Android app is the Expo app in `expo/`; it shares the web app's data and sign-in; why: one ledger for the shop on every device.
- The phone reads and writes only through zod-declared operations in `src/routes/api/public/` and the generated `expo/lib/api.gen.ts`; why: installed builds depend on that contract.
- The phone's bearer token is the admin session token: `src/lib/supabase-auth-api.server.ts` verifies it and handlers use `sessionDb(request)` from `src/lib/mobileDb.server.ts`, not the helper's `supabase`; why: access is decided by the `x-session-token` policies, not by user accounts.
- Logic the web server functions and the phone routes both need lives in a `*.server.ts` helper both call; why: one rule, two callers.
