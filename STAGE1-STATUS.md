# LusoLanga Stage 1 — Messaging implementation status

## Changes in this patch
- Refined the existing visual tokens toward the supplied reference: cool ice-blue surfaces, teal primary actions, white cards, and restrained gold accents.
- Refined the messaging panel, message bubbles, composer, and mobile layout without replacing the app's existing structure or the `Share Work` wording.
- Changed the inbox list so it contains only people with whom the signed-in local app state already has at least one exchanged message. Opening a profile's empty composer does not add a row to the inbox.
- Added `supabase/migrations/202701020001_secure_messaging.sql`, an idempotent Supabase schema/RLS foundation for one-to-one conversations, first-message requests, blocks, message delivery/read metadata, reply references, and post context.

## Important integration blocker — do not call Stage 1 complete
The supplied project is not currently running its app data or messaging through Supabase Auth. `js/store.js` persists the main state to localStorage and synchronizes it with the Python/SQLite `/api/state` and `/api/messages` endpoints in `server.py`. The current UI's user IDs are also created by that custom/local account flow. Supabase RLS relies on `auth.uid()` and therefore cannot securely protect those existing custom IDs.

The SQL migration is a secure target schema, not a drop-in replacement for the current SQLite messaging runtime. Before enabling it in production, the app must migrate sign-in/session handling to Supabase Auth, ensure every real `auth.users.id` has a matching `public.profiles.id`, and replace the legacy message calls with Supabase queries/realtime subscriptions. Do not use a service-role key in the browser. Do not treat localStorage or the current `/api/messages?userId=` endpoint as an authorization boundary.

## Tests run
- `node --check js/app.js` — passed.
- `node --check js/store.js` — passed.
- `node tests/core.test.js` — all 4 existing core test suites passed.
- Supabase migration was reviewed but not executed against the user's Supabase project. No three-account A/B/C API/RLS test has been run. No realtime, delivery, read, typing, attachment, or offline retry integration is claimed as complete.

## SQL and deployment
Run the migration only after reviewing the auth-ID mapping and testing it on a non-production Supabase project. Then test with three real Supabase Auth accounts: A starts a request to B; B accepts; A and B exchange messages; C must be denied by direct PostgREST/API requests. Also test pending-request visibility and block behavior.

No paid provider is required for basic text messaging. Supabase Realtime and Storage usage is subject to the project's plan and quotas. SMS phone verification is not part of this Stage 1 patch.
