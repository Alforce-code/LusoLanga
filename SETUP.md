# Setup
1. Back up your Supabase database if it holds real data. The script replaces existing RLS policies on the app's tables.
2. Supabase > SQL Editor: paste all of `supabase/RUN_IN_SQL_EDITOR.sql` and run it once. Do not paste .js files there.
3. Supabase > Authentication > URL Configuration: set Site URL to your Netlify address.
4. Netlify > Deploys: drag in this folder. Reload the site twice so the new service worker takes over.
5. Test with two real accounts: post, poll vote, profile photo, new chat, voice note.

## Still stored only in each visitor's browser
Connections, bookings, reviews, opportunities, lessons, endorsements, saved posts, notifications, reports and the admin console. Do not rely on the admin passcode for security.
