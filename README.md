# Make Artist House Great Again — Work Exchange App

A multiplayer, game-styled maintenance + work-exchange tracker for an artist house.
Quests, projects, hours, residents with generated avatars, and a free AI "Oracle" you can talk to.

**No algorithm. Just the house.** Chronological log, A→Z lists, a fair-rotation rule you can read, alerts only for what you pick, CSV export.

## Features

| Area | What it does |
|---|---|
| **Hub** | Level/XP, weekly hours ring, the **House Map** game field (rooms glow by what needs doing), the **Entropy Beast** boss (HP = urgent + overdue quests), your quests, up-for-grabs, house effort, chronological log |
| **Quests** | Kanban (Open → In progress → Needs check → Done), drag & drop + arrow buttons, filters by person/room/type, search, recurring chores that respawn, comments thread, verify (stewards) |
| **Projects** | Bigger missions made of quests, progress ring, crew, hours logged, lead, status, target date |
| **Work exchange** | Log hours (optionally tied to a quest), weekly grid per resident vs. commitment, steward verification, CSV export |
| **Residents** | Character cards, profile pages: level, badges, skill tree, kudos wall, trophy case, avatar editor (13 styles, generated locally) |
| **Oracle** (⌘K, `/`, or ✦) | Natural language → actions. AI via Vercel AI Gateway (`google/gemini-3.1-flash-lite`), falls back to an offline parser. Voice input. Can add/update/claim/complete quests, start projects, log hours, send kudos, answer questions. Never deletes. |
| **Auth** | Name + PIN, house invite code, 5-try lockout, one or more house roles per person (owner, community leader, property, exchange, pages, rent keeper) |
| **Joining** | Apply wizard, host review, waiting screen, sign back in with name + PIN. Income answers are deleted on approval; declined applications after 30 days |
| **Rent** | Charges, payments and deposits, recorded only (no money moves). Residents see their own |
| **House life** | Commandments, residency nights, guest book, parking, housing map, mediation requests |
| **Chat** | House chat, plus private messages to one manager you pick |
| **Phone** | Installable web app (PWA), works offline, push notifications by topic |
| **Live** | Supabase Realtime broadcast pings → every open screen refreshes |

## Architecture

- Next.js 16 (App Router, Server Actions), Tailwind v4, AI SDK 7.
- Supabase Postgres. **Browsers never touch the database.** Row Level Security allows a request only when it carries `x-app-secret`, which only the server knows (`APP_DB_SECRET`, stored in `private.app_secret`). The publishable key in the browser is used only for Realtime "something changed" pings with no data in them.
- Sessions: signed HS256 JWT cookie (`SESSION_SECRET`), httpOnly.
- PINs: scrypt with per-PIN salt.

## Env vars

See `.env.example`.

| Var | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase project |
| `APP_DB_SECRET` | Must equal `private.app_secret.secret` in the DB |
| `SESSION_SECRET` | 32+ random bytes, hex |
| `AI_MODEL` | Optional. Any AI Gateway model id |
| `AI_GATEWAY_API_KEY` | Local dev only. On Vercel, auth is automatic (OIDC) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web push key pair and contact URL |
| `AI_DISABLED` | Set to `1` to force the offline parser |

## Local dev

```bash
npm install
cp .env.example .env.local   # fill in
npm run dev
```

Apply `supabase/migrations/*.sql` to your Supabase project in order first.

First visit → `/setup` creates the house and the first admin. Share the invite code; others join at `/join`.

## Rules (also in-app at /how)

- Quest XP = points (+5 high, +10 urgent). Hours = 10 XP/h. Kudos received = 5 XP.
- Level n needs 50·n² XP.
- Fair rotation = fewest open quests, then most hours left this week, then name.

## Deploying

Pushing to `main` deploys to production on Vercel, once the **Code check** on GitHub passes (lint, types, migrations, build).
If it fails, the current version stays live. Other branches get a preview link.
Previews use their own test database (the Supabase project `artist-house-preview`), so fake data is fine there.
It has no timer job, so reminders and the 30-day clean-up don't run on previews. Push alerts are off there too.
Database changes are not automatic. Apply each new file in `supabase/migrations` to the preview project before pushing a branch
that needs it, and to production before pushing to `main`.
