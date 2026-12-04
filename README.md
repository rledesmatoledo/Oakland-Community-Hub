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

Some people need to post without their name attached, so anonymous posting is a core feature. Privacy is built into the database, so an anonymous post can't be traced back to its author by other users.

## Features

- **Feed** with Safety and Neighbors categories, filters, upvotes, and pull to refresh
- **Anonymous posting** (on by default)
- **Threaded replies**, one level deep
- **Reports** on posts and comments, with automatic hiding after three reports
- **Safety tab** using City of Oakland open data, shown at the block level only
- **Help tab** with crisis lines and local resources (988, 211, Oakland 311, food, housing)
- **Upcoming in Oakland**: City Council meetings from Legistar (Ticketmaster concerts and sports coming soon)
- **English and Spanish**
- **Installable PWA** with a home-screen icon and full-screen mode on iPhone and Android
- **Your posts**, a "You" tag on your own content, and a safer delete flow

## Privacy and security

- **Row Level Security on every table.** Users can only read and change their own rows.
- **Anonymous posts stay anonymous.** The app reads posts and comments through database views that never return `user_id`. Author names are left out when a post is anonymous.
- **Rate limits in the database.** Triggers cap how fast an account can post, comment, and report.
- **Blocked terms.** A trigger rejects posts and comments that contain banned words. The list lives in a locked table, not in the code.
- **Username rules.** Case-insensitive uniqueness, a format check, reserved names, and the blocked-terms check, enforced by the database.
- **Bot protection** with Cloudflare Turnstile on signup, login, and password reset.
- **18+ agreement** at signup, recorded with the privacy policy version.
- **Safety data is limited.** Addresses are rounded to the block. No coordinates and no case numbers are shown.
- **No admin keys in the app.** The Supabase service role key is never used in the Next.js app. Secrets live only in environment variables.

## Tech stack

- **Frontend:** Next.js 16 (App Router), React, Tailwind CSS v4
- **Backend:** Supabase (Postgres, Auth, Row Level Security, triggers, views)
- **Hosting:** Vercel
- **Domain and security:** Cloudflare (DNS, Turnstile, Email Routing)
- **Email:** Resend (SMTP for account emails)
- **Data:** City of Oakland open data (CrimeWatch), Oakland Legistar, Ticketmaster Discovery API (coming soon)

## How it works

- The client talks to Supabase directly. Every read goes through RLS or a privacy view, and every write is checked by RLS policies and triggers.
- Server routes (`/api/crime`, `/api/events`) fetch outside data, strip it to the fields the app needs, and cache results for an hour.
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

- Notifications for replies and safety posts near you
- Load more and a "My zip / All Oakland" filter
- Translate button for posts
- Ticketmaster events (waiting on API approval)
- Offline screen

---

Built by Roberto Ledesma · Not affiliated with the City of Oakland