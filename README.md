# LusoLanga — Show Your Craft. Find Your Chance.

**LusoLanga** (*"luso langa"* means *"my skill / my craft"* in Chichewa) is a mobile-first skills, services, talent discovery, and opportunity Progressive Web App (PWA) designed for Malawi and beyond — ready to wrap into Android and iOS apps with Capacitor.

## What Is Included
- **Cohesive Sky, Deep Teal & Warm Gold Visual System** preserving LusoLanga's structure, screens, navigation, and `"Share Work"` terminology.
- **Hardened Private Messaging (Stage 1)**:
  - Inbox search, **Inbox / Requests / Archived** tabs, unread counts, timestamps, previews.
  - Opening a profile or empty composer **never** creates a permanent inbox entry until a real message is sent.
  - Message requests (**Accept / Decline / Block**) and unblock support.
  - Strict server-enforced participant isolation (A/B/C), session-token authentication, sender spoofing prevention, duplicate prevention (`clientMessageId`), and offline retry outbox.
  - Private attachments (images, PDFs, documents, audio/voice notes ≤ 20 MB with MIME validation and private participant-only download).
  - Reply quotes, message reactions, copy text, sender retraction/delete, typing indicator, delivery & read receipts (`sent` / `delivered` / `read`).
- **Core Platform (Stage 2)**:
  - Accounts & authentication (registration, login, logout, change password, session persistence).
  - Rich user profiles with **Portfolio** projects, **Bookable Services & Rate Cards**, **Availability**, **Skills & Endorsements**, **Client Reviews**, and **QR Share Badge**.
  - **Share Work** feed (`Board` / `Stream`), video/reel lightbox, polls, reactions, threaded comments, saves, and social sharing.
  - **Opportunities Marketplace** with deterministic Skill Match % breakdown, one-click apply, applicant pipeline, and **Problem & Task Board** with proposals.
  - **LusoLanga Lessons** multi-module builder, enrollment tracking, Q&A, and completion certificates.
  - **Bookings & Work Agreements** with two-party acceptance and single-use, 15-minute expiring **6-digit Job Handshake confirmation codes**.
  - **Skill Vouches** with relationship context, duplicate prevention, self-vouch prevention, and revocation.
  - **Protected Admin & Moderation Console**, reports, verification requests, JSON data export, and English / Chichewa (`EN / NY`) switcher.
- **PWA + Capacitor**: `manifest.json`, `sw.js` (v12, never caches `/api/` or cross-origin private data), `capacitor.config.json`.
- **Supabase Production Schema & Migrations**: `supabase/schema.sql`, `supabase/migrations/202701020001`–`0006`, and combined bundle `supabase/APPLY_ALL_MIGRATIONS.sql`.
- **Netlify Ready**: `netlify.toml` with security headers, blocked private paths, cache rules, and SPA fallback.

## Running Locally (Secured Local Backend + SQLite)
Requires Python 3 (stdlib only — zero external Python dependencies).

```bash
python server.py
```
Then open `http://localhost:8001/index.html`.

To run the automated tests:
```bash
node tests/core.test.js
node tests/extended_store_test.js
python tests/messaging_security_test.py
```

## Supabase Setup (Production Backend)
1. In your Supabase Dashboard (`js/config.js` already holds only the public URL and publishable key), open **SQL Editor**.
2. Ensure the base schema (`supabase/schema.sql`) is already applied (verified present on the configured instance for core tables).
3. Run `supabase/APPLY_ALL_MIGRATIONS.sql` (or apply `supabase/migrations/202701020001` through `0006` in order).
4. Review Storage buckets created:
   - Public: `avatars`, `public-media`
   - Private: `message-attachments`, `verification-evidence`
5. Enable Email/Password (and optionally Google OAuth) in **Supabase Auth -> Providers**.
6. Never put a `service_role` key or database password in `js/config.js` or frontend code.
7. Run three-account (A/B/C) verification against your live Supabase staging project after applying the migrations.

## Netlify Deployment
1. Push the `luso_final` directory (or configure Netlify base directory to `luso_final`).
2. `netlify.toml` sets `publish = "."`, blocks `/server.py`, `/data/*`, `/supabase/*`, and `/tests/*`, adds security headers, and configures proper `sw.js` / `index.html` caching.
3. No build command is required.
4. Set any optional public config in Netlify environment variables; never expose private secrets in frontend builds.
