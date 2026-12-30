# LusoLanga — Show Your Craft. Find Your Chance.

**LusoLanga** (*"luso langa"* means *"my skill / my craft"* in Chichewa) is a mobile-first social talent, opportunity, booking, and skill-learning Progressive Web App (PWA) designed for Malawi and Africa — ready to wrap into Android and iOS apps with Capacitor.

## What Is Included
- **Landing Page & 3-Step Onboarding** matching the slate & turquoise-mint (`#102028` / `#38C0B0` / `#88949E`) design system with zero gradients and crisp inline SVG icons.
- **Skill Board** (`Board` / `Stream` views): photo/video/text showcases, reactions, threaded comments, saves, shares, spotlights.
- **Opportunities Marketplace**: paid gigs, full-time roles, collaborations, apprenticeships, **live Skill Match % with breakdown**, one-click Apply, **Applicant Pipeline** (`Applied -> Shortlisted -> Interview -> Hired / Declined`), and Application Tracker.
- **Bookable Services & Rate Cards**: structured booking flow (`Requested -> Accepted -> In Progress -> Completed`), direct coordination in chat, and **Client Reviews**. No in-app payments.
- **LusoLanga Lessons**: multi-module course builder (text + video uploads/embeds), enrollment tracking, progress bar, **Lesson Q&A**, **Completion Certificates**, and instructor stats.
- **Trust, Safety & Privacy**: Peer skill endorsements, verification badge requests, Report/Block moderation, **Privacy settings** (toggle WhatsApp visibility, export account JSON), **English / Chichewa (`EN / NY`) switcher**, and a **Protected Admin & Moderation Console**.
- **Messages & Alerts**: 1-on-1 chat, browser **Voice Note recorder**, embedded booking/application cards, and unified alert center.
- **PWA + Capacitor Mobile Packaging**: `manifest.json`, `sw.js`, and `capacitor.config.json`.
- **Production Backend Blueprint**: `supabase/schema.sql` (19 tables + indexes + strict Row Level Security), `supabase/seed.sql`, and `.env.example`.

## Run Locally with Real SQLite Backend & Database
```bash
python server.py
# Open http://localhost:8001/index.html
```
This launches the built-in Python server backed by a real SQLite database (`data/lusolanga.db`) storing users, salted `scrypt` password hashes, workspace state (posts, messages, lessons, opportunities, bookings, reviews), and registration/login audit events viewable inside **Settings → Admin Console** (`LUSO@Admin2026`).

## Run Automated Core Tests
```bash
node tests/core.test.js
```

## Connect Real Backend Services Later
1. **Supabase (Auth, DB, Realtime, Storage):**
   - Create a project at Supabase and run `supabase/schema.sql` in the SQL Editor.
   - Enable **Google OAuth** inside *Authentication -> Providers -> Google*.
   - Copy `.env.example` to `.env` and populate `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
   - Swap local storage calls in `js/store.js` / `js/adapters.js` with the Supabase JS client.
2. **Android & iOS App Build (Capacitor):**
   ```bash
   npm init -y
   npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
   npx cap add android
   npx cap sync
   npx cap open android
   ```
3. **Admin Console Access (Local Mode):**
   - Inside **Profile -> Settings -> Admin Console**, enter the initial passcode `LUSO@Admin2026` (client-side preview gate; in production enforce `public.is_admin()` via Supabase RLS).
