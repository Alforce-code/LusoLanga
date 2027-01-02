# LusoLanga / CONNECT implementation audit

## Current verified state

The supplied project is a vanilla HTML/CSS/JavaScript PWA. The current application has a large local state store in `js/store.js`, a Python/SQLite API in `server.py`, and a Supabase schema blueprint. Existing UI features include a feed, profiles, connections, messaging, opportunities, bookings, lessons, notifications, reports, and moderation views.

Checks run locally:

- `node --check js/app.js` — passed.
- `node --check js/store.js` — passed.
- `node tests/core.test.js` — all 4 existing suites passed.

These tests do not prove Supabase integration, realtime messaging, RLS isolation, file upload security, or production deployment.

## Blocking issues before Stage 1 can be called complete

1. **Authentication mismatch:** the active account system creates local IDs and stores a client-side password representation. Supabase RLS requires the authenticated Supabase user UUID (`auth.uid()`). Real users must sign in through Supabase Auth and have matching `public.profiles` rows.
2. **Messaging is still legacy:** `sendMessage`, `fetchMessages`, and `markThreadRead` use local state and `/api/messages` endpoints. The Python endpoint accepts a user ID from the request; that is not a trustworthy authorization boundary.
3. **Data model mismatch:** the existing Supabase `messages` table uses `body`, while the legacy UI uses `text`. A mapping and migration are required.
4. **Demo identities:** seeded demo profiles use string IDs, not UUIDs from Supabase Auth. They must remain clearly marked as demos and must not be treated as real authenticated users in private messaging.
5. **External verification unavailable:** no Supabase SQL execution, three-account API test, or hosted Netlify deployment was performed in this environment.

## Added hardening migration

`supabase/migrations/202701020002_messaging_rpc_hardening.sql` moves conversation creation, request response, and read receipts behind authenticated database functions. It removes direct conversation state mutation and broad message update permissions. Apply it only after migration `202701020001_secure_messaging.sql` and after verifying the expected base schema exists.

## Required acceptance tests

Use three real Supabase Auth accounts A, B, and C:

- A starts a request to B; only A and B can see the conversation.
- B accepts; A and B exchange messages.
- C cannot select the conversation or its messages through PostgREST or direct API calls.
- C cannot insert a message with A as `sender_id` or target the A/B conversation.
- B can decline a pending request; A cannot accept its own request.
- A blocked pair cannot create or continue a conversation.
- Opening an empty chat does not create a conversation or inbox entry.
- Duplicate client retries do not create duplicate messages.

## Remaining roadmap

Stage 1 must be integrated and pass the tests above before Stage 2 is expanded. Stages 3 and 4 are not implemented by this audit. Each requires its own schema, RLS/RPC design, abuse analysis, UI, and tests as requested.
