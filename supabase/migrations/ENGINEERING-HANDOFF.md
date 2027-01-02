# LusoLanga engineering handoff — 2 January 2027

## What is in this working copy

- Existing vanilla HTML/CSS/JavaScript PWA and assets retained.
- The current visual tokens remain cool ice-blue, white cards, teal actions and restrained gold accents to match the supplied CONNECTLY reference.
- `js/backend.js` adds a Supabase JS client adapter for Auth, profile bootstrap, private conversations, message pagination/send, read/delivered receipts, typing presence, private attachments and early Work Deal / Problem Board operations.
- `index.html` loads the Supabase v2 browser SDK and the adapter.
- Migrations `202701020001`–`202701020005` add secure messaging, server-side conversation/request/read RPCs, work workflow tables, storage policies and an Auth-to-profile trigger/privilege guard.

## Critical status: not yet production complete

The existing application is still primarily driven by `js/store.js` local state and its Python/SQLite API. The current sign-up/sign-in handlers in `js/app.js` still call the local `S.register()` / `S.loginEmail()` functions. They have **not** been converted to await `LusoBackend.auth.signUp()` / `signIn()`, and the existing message UI has **not** been switched from `/api/messages` to `LusoBackend.messaging`.

Therefore:
- Existing local/demo flows continue to work as before.
- The new Supabase adapter is available as a backend integration layer, but is not yet the active source of truth for the UI.
- Applying SQL alone will not make the app use Supabase.
- Do not launch or advertise the Supabase messaging and workflow features as completed.
- The A/B/C RLS test, Supabase SQL execution, realtime test, attachment test and production deployment have not been run.

## Migration order

Apply these in a Supabase staging project, in this order:

1. `supabase/migrations/202701020001_secure_messaging.sql`
2. `supabase/migrations/202701020002_messaging_rpc_hardening.sql`
3. `supabase/migrations/202701020003_trust_workflow_features.sql`
4. `supabase/migrations/202701020004_messaging_storage_hardening.sql`
5. `supabase/migrations/202701020005_auth_profile_security.sql`

These are designed to be re-runnable, but review them against the live schema first. Do not run directly on production without a backup. Storage bucket creation assumes the standard Supabase `storage` schema is enabled.

## Remaining engineering work (must be completed before production)

1. Replace local registration/login with Supabase Auth. The migration trigger creates a `profiles` row using Auth user metadata. Handle email confirmation and password reset.
2. Map all real profile IDs to Auth UUIDs. Keep demo accounts clearly separate; never attempt to send private messages to demo string IDs.
3. Replace message list/send/read code in `js/store.js` and `js/app.js` with Supabase operations. Add realtime channel lifecycle cleanup, retry queue, stable `client_message_id`, and offline UI state.
4. Build actual UI for request accept/decline/block, typing, delivered/read receipts, attachments, replies and post-context cards.
5. Add RLS integration tests with three Auth users (A/B/C), including direct PostgREST requests. Test that C cannot read or send to A/B.
6. Add complete Supabase persistence for posts, profiles, connections, bookings, reviews, opportunities, lessons, saves, notifications and reports; remove client-trusted admin gates and legacy local-state writes for real accounts.
7. Build and test the Work Deal, Job Handshake, Skill Passport, Problem Board and Stage 4 user interfaces. The migration currently supplies the data foundation for several, not finished user-facing features.
8. Add moderation/rate-limit policy, audit events, signed-media lifecycle, pagination and accessibility/language QA.
9. Deploy to Netlify and run real-device acceptance tests on slow mobile data.

## Paid service notes

- Supabase Auth email/password, Postgres, Realtime and Storage have plan quotas; usage above free allowances may incur cost.
- Phone verification requires an SMS provider and normally incurs per-message charges. This is required for the Job Handshake phone-confirmation rule.
- No payment gateway is required for Work Deal because this product does not hold or transfer money.
- Voice transcription/matching would require a paid speech/AI service if added; the current adapter only stores audio.
- QR generation itself can be done in-browser; the one-time-code flow does not inherently require a paid QR service.

## Local checks performed

- `node --check js/backend.js` — passed.
- `node --check js/store.js` — passed.
- `node --check js/app.js` — passed.
- `node --test tests/core.test.js` — passed (4 existing core suites).

Not run: PostgreSQL migration execution, Supabase Auth, RLS/API penetration tests, realtime, storage, SMS, Netlify deployment or three-account tests.
