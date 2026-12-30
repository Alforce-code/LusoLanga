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



   npx cap open android
   ```
3. **Admin Console Access (Local Mode):**
   - Inside **Profile -> Settings -> Admin Console**, enter the initial passcode `LUSO@Admin2026` (client-side preview gate; in production enforce `public.is_admin()` via Supabase RLS).
