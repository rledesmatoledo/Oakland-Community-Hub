# Oakland Hub

A neighborhood app for Oakland, CA: posts from neighbors, public safety data, local help, and upcoming events. Built for phones.

**Live (private beta):** [theoaklandhub.org](https://theoaklandhub.org)

<table>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/feed.png" width="220" alt="Feed" /><br />
      <sub><b>Feed</b><br />Upcoming events up top, then neighbor posts filtered by Safety or Neighbors</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/post.png" width="220" alt="Post with threaded replies" /><br />
      <sub><b>Post and replies</b><br />Threaded replies, anonymous by default, with a "You" tag on your own</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/safety.png" width="220" alt="Safety tab" /><br />
      <sub><b>Safety</b><br />City of Oakland police data at the block level, with a citywide trend</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top">
      <img src="docs/screenshots/help.png" width="220" alt="Help tab" /><br />
      <sub><b>Help</b><br />Crisis lines and local resources, one tap to call or text</sub>
    </td>
    <td align="center" valign="top">
      <img src="docs/screenshots/events.png" width="220" alt="Upcoming in Oakland" /><br />
      <sub><b>Upcoming in Oakland</b><br />City Council meetings pulled from the city's public calendar</sub>
    </td>
    <td align="center" valign="top">
      <img src="docs/screenshots/me.png" width="220" alt="Me tab" /><br />
      <sub><b>Me</b><br />Your posts, alerts (coming soon), privacy, and English/Spanish</sub>
    </td>
  </tr>
</table>

<sub>Zip codes and street addresses are blurred in these screenshots.</sub>

## Why I built it
 
I live in Oakland, and the neighborhood information I care about is scattered across group chats, city websites, and national apps that aren't built around Oakland. Oakland Hub puts it in one place: posts from neighbors, public safety data, local help resources, and upcoming events, for Oakland zip codes only.
 
Some people need to post without their name attached, so anonymous posting is a core feature. Privacy is built into the database, so other users can't trace an anonymous post back to its author. The author is still stored privately so I can handle abuse reports and account deletions, and the privacy page says so.
 
## Features
 
- **Feed** with Safety and Neighbors categories, filters, upvotes, pull to refresh, Load more (cursor-based), month dividers, and relative times
- **Anonymous posting** (on by default)
- **Threaded replies**, one level deep
- **Reports** on posts and comments, with automatic hiding after three reports
- **Safety tab** using City of Oakland open data, shown at the block level only
- **Help tab** with crisis lines and local resources (988, 211, Oakland 311, food, housing)
- **Around Oakland**: upcoming City Council meetings from Legistar, with a News tab ready for local headlines once outlets give permission
- **English and Spanish**
- **Installable PWA** with a home-screen icon and full-screen mode on iPhone and Android
- **Your posts**, a "You" tag on your own content, and a safer delete flow
- **Moderator page** (admin only): review queue with Keep / Hide / Delete, a users list, and logged reveals
- **Landing page** for visitors who aren't signed in
 
## Privacy and security
 
- **Row Level Security on every table.** Users can only read and change their own rows.
- **Anonymous posts stay anonymous.** The app reads posts and comments through database views that never return `user_id`. Author names are left out when a post is anonymous.
- **Rate limits in the database.** Triggers cap how fast an account can post, comment, and report.
- **Blocked terms.** A trigger rejects posts and comments that contain banned words. The list lives in a locked table, not in the code.
- **Username rules.** Case-insensitive uniqueness, a format check, reserved names, and the blocked-terms check, enforced by the database.
- **Bot protection** with Cloudflare Turnstile on signup, login, and password reset.
- **18+ agreement** at signup, recorded with the privacy policy version.
- **Safety data is limited.** Addresses are rounded to the block. No coordinates and no case numbers are shown.
- **Moderation with an audit log.** Moderator tools run through Postgres security-definer functions that check an admins table first. Anonymous authors and account emails are hidden unless a moderator uses a logged reveal, and the users list never counts anonymous posts per person.
- **Hidden admin area.** Non-admins see no moderator UI, and the moderator route returns a normal 404.
- **Privacy-friendly analytics.** Vercel Web Analytics with no cookies; query strings and URL fragments are stripped before sending.
- **No admin keys in the app.** The Supabase service role key is never used in the Next.js app. Secrets live only in environment variables.
 
## Tech stack
 
- **Frontend:** Next.js 16 (App Router), React, Tailwind CSS v4
- **Backend:** Supabase (Postgres, Auth, Row Level Security, triggers, views)
- **Hosting:** Vercel (with Web Analytics)
- **Domain and security:** Cloudflare (DNS, Turnstile, Email Routing)
- **Email:** Resend (SMTP for account emails)
- **Data:** City of Oakland open data (CrimeWatch), Oakland Legistar, Ticketmaster Discovery API (coming soon)
 
## How it works
 
- The client talks to Supabase directly. Every read goes through RLS or a privacy view, and every write is checked by RLS policies and triggers.
- Server routes (`/api/crime`, `/api/events`, `/api/news`) fetch outside data, strip it to the fields the app needs, and cache the results (30 to 60 minutes).
- The database setup is recorded in `supabase/schema-original.sql` and `supabase/changes.sql`.
 
## For developers
 
You'll need your own Supabase project with the schema from `supabase/`.
 
```bash
git clone https://github.com/rledesmatoledo/Oakland-Community-Hub.git
cd Oakland-Community-Hub
npm install
```
 
Create `.env.local` in the project root with these variables:
 
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TICKETMASTER_API_KEY=        # optional, enables Ticketmaster events
```
 
Then run:
 
```bash
npm run dev
```
 
## Roadmap
 
Planned, roughly in order. Some depend on permission from outside sources.
 
**Waiting on**
- Local news headlines from Oakland outlets (pending permission)
- Oakland Public Library events (pending permission)
- Ticketmaster concerts and sports (waiting on API approval)
 
**Next up**
- "Nearby" filter: your zip plus the zips that border it, with no location tracking
- Edit a post for a few minutes after posting
- More moderator tools: suspend accounts and announcements
- Safety tab trends: which report types are rising or falling, by week and time of day
 
**Before a public launch**
- Two-factor sign-in for admin accounts
- Limit duplicate accounts made with email aliases
 
**Later**
- Notifications for replies to your posts and safety posts near you
- Translate button for posts and comments
- Know your rights links in the Help tab
- Offline screen
- Change your username or zip
 
---
 
Built by Roberto Ledesma · Not affiliated with the City of Oakland
 
