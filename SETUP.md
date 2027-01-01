# LusoLanga Setup & Deployment Guide

## 1. Run Database Migration in Supabase
1. Back up your Supabase database if it holds real user data.
2. Open **Supabase Dashboard > SQL Editor**.
3. Paste **all** of `supabase/RUN_IN_SQL_EDITOR.sql` (or run `supabase/migrations/20270102000000_full_platform.sql` if you already ran the first two migrations) and click **Run**. It is safe to re-run.
4. Grant yourself admin rights (replaces the old insecure client passcode):
   ```sql
   update public.profiles
   set is_admin = true
   where id = (select id from auth.users where email = 'YOUR_ADMIN_EMAIL_HERE');
   ```
5. Open **Supabase > Authentication > URL Configuration** and set **Site URL** to your Netlify URL (needed for email confirmation and password reset links).

## 2. Deploy to Netlify
1. Drag the `netlify-site` folder into **Netlify > Deploys** (or push to GitHub and connect the repo).
2. Reload the live site twice so service worker `v15` takes over.

## 3. Optional: Compress Demo Videos for Faster Mobile Data
The bundled demo `.mp4` files in `assets/` are 2.4–8.9 MB each. They use `preload="metadata"` so they do not download until viewed, but you can shrink them further with ffmpeg:
```bash
ffmpeg -i assets/video-trade-carpentry.mp4 -vf scale=-2:720 -crf 28 -movflags +faststart assets/video-trade-carpentry-sm.mp4
```

## 4. Two-Account & Security Verification Checklist
- **Account A (Talent)** & **Account B (Client/Employer)**: sign up, log out, reset password, log back in, edit profile & avatar.
- **Share Work**: publish a text post, photo post, video post, and Before/After post; confirm immediate top-of-feed appearance, edit post, delete post.
- **Messaging**: open chat from a post and profile; test sent/delivered/read ticks, typing indicator, photo, file, voice note, reply, reaction, edit, delete, search, load older messages, offline retry, block/report.
- **Outsider Privacy Test (Account C)**: try querying `messages` or `chat-files` / `voice` storage paths belonging to Account A + B; RLS must return 0 rows / 403. Also confirm Account C cannot call `admin_get_overview()` or set `profiles.is_admin = true` or `verified = true`.
- **Bookings & Reviews**: Account B books Account A -> Accept -> Start Work -> Mark Completed -> leave review. Confirm Account B cannot leave a review without a completed booking.
