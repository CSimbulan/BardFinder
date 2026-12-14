# 🎵 BardFinder Toronto

Find live music in Toronto: who's playing tonight, where, and which of your friends are going.

## What it does

- 🗺️ **Map of Toronto's music venues**: a toy-city map with tonight's shows on the buildings, and
  buskers playing right now. North stays up; the compass points the way to the venue you picked.
- 🎟️ **Shows**: tonight, tomorrow and coming up, with one search for shows, bands and venues, quick
  filters, and an All shows / My shows switch (going, hosting, past).
- 🎤 **Bands**: band pages with their next show, where they've played and their lineups. Follow a
  band to hear when they play, host a show, or come off a lineup.
- 🏟️ **Venues and organisers**: post a show, invite bands, take requests to play, and manage your
  venue's page.
- 👥 **Friends**: see who's going out, and share your location with the friends you choose for a
  set time.
- ✅ **Check-ins**: scan a venue's QR code (or check in by location) at a show. Check-ins add up on
  your profile, with a pixel character you can dress from the store.
- 📱 Installable on iPhone and Android (PWA).

---

## Quick start

Needs **Node.js 22**.

```bash
npm install
npm run dev:local
```

Open [http://localhost:3000](http://localhost:3000). `dev:local` needs no settings: it starts a
throwaway Postgres on your machine, loads the venues and sample shows, turns on a dev sign-in (any
email, no password) and prints emails to the log. Everything is wiped when you stop it.

### Against your own database

Copy `.env.example` to `.env.local` and fill it in (it explains each setting: a Neon development
database, `AUTH_SECRET`, and optionally Brevo for email). Then:

```bash
npx prisma migrate deploy   # apply the migrations
npm run dev
```

---

## How it's built

- **Next.js 16** (App Router) and **React 19**, TypeScript throughout.
- **GraphQL**: Pothos builds the schema on the server (`src/server/graphql/`), served by GraphQL
  Yoga at `/api/graphql`; the client uses Apollo with types from GraphQL Codegen (`src/gql/`).
- **PostgreSQL** (Neon) through **Prisma 7**. The schema and migrations are in `prisma/`.
- **Auth.js** with email and password; **Brevo** sends confirmation and reset emails.
- **MapLibre GL** with OpenFreeMap tiles for the map.
- Hosted on **Vercel**.

```
src/
├── app/            ← pages and API routes (Next.js App Router)
├── client/         ← screens and components, by area
│   ├── map/        ← the map (VenueMap.tsx) and its screen
│   ├── events/     ← Shows, show pages, search, My shows
│   ├── artists/    ← band pages, lineups, Following
│   ├── venues/     ← venue pages, Add Venue, Admin
│   ├── player/     ← My Bard, the Bag, Store, Settings
│   ├── friends/  inbox/  points/  buskers/  avatar/  components/
│   └── operations.ts  ← every GraphQL query and mutation the client sends
├── server/         ← GraphQL schema, auth, database, notices, imports
└── lib/            ← shared rules (times, prices, search, filters), with their unit tests
prisma/             ← schema.prisma, migrations, seed data
scripts/            ← dev-local, venue and event syncs, admin:grant, new migrations
e2e/                ← Playwright tests
test/               ← API and database tests (Vitest)
```

### Everyday commands

| Command                                                 | What it does                                                               |
| ------------------------------------------------------- | -------------------------------------------------------------------------- |
| `npm run dev:local`                                     | The app against a throwaway local database                                 |
| `npm run dev`                                           | The app against the database in `.env.local`                               |
| `npm test`                                              | Unit and API tests (Vitest, each with its own throwaway database)          |
| `npm run test:e2e`                                      | Browser tests (Playwright; starts `dev:local` itself)                      |
| `npm run lint` · `npm run typecheck` · `npm run format` | ESLint, TypeScript, Prettier                                               |
| `npm run db:migrate -- --name <name>`                   | Make a migration from changes to `prisma/schema.prisma`                    |
| `npm run codegen`                                       | Regenerate `schema.graphql` and the client types after changing the schema |
| `npm run staging:account -- <email> <username>`         | Make a test account on staging (see "Staging and Releases")                |

CI (`.github/workflows/ci.yml`) runs lint and types, the unit tests, a build, and the browser tests
in Chromium and Firefox on every pull request.

---

## Venue Data

The map's venues come from **OpenStreetMap** (© OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright)),
saved to the database by `scripts/sync-venues.mts` (the rules are in `src/server/venues/osm.ts`):

- **Which places:** bars, pubs, nightclubs, music venues, beer gardens, concert halls and theatres
  (except comedy clubs and cinemas) in the City of Toronto, plus anything tagged `live_music=yes`.
- **Hand-picked venues** (`src/server/db/seed-data.ts`) keep their ids (`v1`…`v33`), their own names and
  the details OpenStreetMap lacks. They stay on the map even if OpenStreetMap loses them.
- The sync only writes OpenStreetMap's fields. Check-in points, supporter deals, the owner, hours
  overrides, `hidden` and each venue's QR secret belong to the app and are never touched. Venues that
  disappear from OpenStreetMap are hidden (`active = false`), not deleted.
- If OpenStreetMap suddenly returns over 30% fewer venues, the sync refuses to write (pass `--force`
  if the drop is real).
- The map loads every venue at once from `GET /api/venues` (cached by the CDN for an hour).
- Missing or wrong details? Fix them on [openstreetmap.org](https://www.openstreetmap.org) and they arrive
  with the next sync.

Run the sync. It writes to the database `DATABASE_URL` points at (from the environment, else `.env.local`):

```bash
npm run sync:venues -- --dry-run   # fetch and report only; writes nothing
npm run sync:venues                # fetch and save
```

`npm run dev:local` loads a saved copy instead of fetching: `prisma/seed/osm-venues-toronto.json`.
Refresh it with `npm run sync:venues -- --dry-run --out prisma/seed/osm-venues-toronto.json`.

**Weekly refresh:** `.github/workflows/sync-venues.yml` runs the sync every Monday (and from
**Actions → Sync venues → Run workflow**). It needs a repository secret named `DATABASE_URL` holding the
production database's connection string (set up at the switch-over), so it's turned off on GitHub until
then: add the secret, then **Actions → Sync venues → Enable workflow**.

---

## Event Import

Besides the shows people post, events can be imported from **Ticketmaster's Discovery API** by
`scripts/sync-events.mts` (fetching and mapping in `src/server/events/ticketmaster.ts`, saving in
`src/server/events/import.ts`). **It's off in production** until Ticketmaster's terms have been checked.
Their developer terms (read 2026-12-09) forbid deriving revenue from the API, allow storing event
content only "for reasonable periods", and ask for removal within 24 hours when an owner requests it
(an admin's **Hide** does that).

- **What:** music events in the City of Toronto for the next 60 days, searched a week at a time.
  Shows with no time yet, or whose venue has no location, are left out.
- **Venues:** each Ticketmaster venue becomes the hand-picked or OpenStreetMap venue with the same name
  close by, else a new venue with the id `tm-<Ticketmaster id>`.
- **Updates:** each run updates what Ticketmaster owns (title, time, venue, prices, link, cancelled).
  Postponed shows count as cancelled until they get a new date. An admin's Hide is never undone.
  Upcoming shows missing for 3 days become `REMOVED`, and return if listed again.
- **Shows someone already posted** (same venue and day, similar name): `DUPLICATES` in `import.ts`
  says what to do: `"keep-both"` (now), `"skip-imported"` or `"hide-user-event"`. Each run lists the pairs.
- Tickets link to Ticketmaster, labelled "Tickets on Ticketmaster".

```bash
npm run sync:events -- --dry-run   # fetch and report only (needs TICKETMASTER_API_KEY)
npm run sync:events                # fetch and save
```

`npm run dev:local` loads `prisma/seed/ticketmaster-sample.json` (made-up shows at real venues, moved to
today's dates). `--from <file>` only writes to a local database.

**Turning it on** (after the terms check): add the repository secrets `TICKETMASTER_API_KEY` (the
Consumer Key from developer.ticketmaster.com) and `DATABASE_URL`, then the repository **variable**
`TICKETMASTER_IMPORT` = `on`. `.github/workflows/sync-events.yml` then runs daily.

---

## QR Code Check-ins

Admins open a venue's printable QR code from its page (**Venue QR Code**, at `/venue/<id>/qr`). Each code
holds the venue's id and a random secret (`bardfinder:checkin:<id>:<secret>`), so codes can't be made up
from a venue id. Make someone an admin with `npm run admin:grant -- <email or username>`; with
`npm run dev:local`, tick **Sign in as an admin** on the dev sign-in form.

---

## Staging and Releases

The app runs on **Vercel** (Hobby plan), as two sites from two branches:

| Site                            | Branch    | Vercel environment  | Database                              |
| ------------------------------- | --------- | ------------------- | ------------------------------------- |
| Live: `bard.website`            | `main`    | Production          | the production Neon project           |
| Staging: `staging.bard.website` | `staging` | Preview (`staging`) | the `bardfinder-staging` Neon project |

- **Pull requests go into `staging`** (GitHub's default branch, so new PRs and Dependabot's aim
  there by themselves). Merging one updates staging a couple of minutes later.
- **Releasing** puts what's on staging live, by moving `main` up to `staging`:

  ```bash
  git fetch origin
  git push origin origin/staging:main
  ```

  Git only allows this as a fast-forward, so the live site never gets anything staging hasn't had.

- **Hotfix** (live is broken and `staging` has unreleased work): branch from `main`, open a PR into
  `main`, merge it (that releases it), then merge `main` into `staging`.
- **Rolling back**: Vercel → Deployments → the previous Production deployment → Instant Rollback.

### Staging is a test site

Staging is public but takes **no sign-ups** (the server refuses them on every Vercel preview), shows a
small "Staging" label at the top and asks search engines to skip it. Its database starts empty of
players: testers get accounts made by hand.

Put the staging database's connection string (Neon → `bardfinder-staging` → Connect, **Connection
pooling off**) in a file named `.env.staging` in the project folder (git-ignored):

```bash
DATABASE_URL="postgresql://..."
```

Then:

```bash
npm run staging:account -- tester@example.com tester_1          # a test account; prints its password once
npm run staging:account -- you@example.com your_name --admin    # an admin
npm run admin:grant -- someone@example.com --staging              # make an existing account an admin
npm run sync:venues -- --staging                                  # load or refresh the venues
```

With `--staging` (and always for `staging:account`) a script reads only `.env.staging`, never
`.env.local` or the shell, so it can't write to another database by mistake.

Vercel only runs the cron jobs in `vercel.json` (reminders, clean-up) on Production, so staging has
none.

### Vercel settings

Settings → Environment Variables. Each variable is set **twice**, with different values:

| Variable                      | Production only              | Preview, Git branch `staging` only |
| ----------------------------- | ---------------------------- | ---------------------------------- |
| `DATABASE_URL`                | production Neon              | staging Neon                       |
| `DIRECT_URL`                  | production Neon, pooling off | staging Neon, pooling off          |
| `AUTH_SECRET`                 | its own secret               | a different secret                 |
| `AUTH_URL`                    | `https://bard.website`       | `https://staging.bard.website`     |
| `BREVO_API_KEY`               | production key               | a separate "staging" key           |
| `EMAIL_FROM`, `CONTACT_EMAIL` | as usual                     | as usual                           |
| `SUPPORT_EMAILS`              | the team                     | your own address                   |
| `CRON_SECRET`                 | yes                          | not needed                         |

Never tick "Preview" for **all** branches on a production value: every branch preview would then
use the live database. Previews of other branches get no database at all; they still show whether
the branch builds.

Also: Settings → Environments → Production tracks `main` (as before); Settings → Domains has
`staging.bard.website` connected to Preview, branch `staging`; Deployment Protection is off, so
staging is public. The GitHub Actions syncs (venues, events) always run `main`'s code, since they
write to the production database.

### Migrations apply themselves

Before building, `npm run build` runs `scripts/migrate-on-deploy.mts`. On Production builds it
applies any new migrations (`prisma migrate deploy`) to the production database, and on staging
builds to the staging database, each through that site's `DIRECT_URL`. Previews of other branches,
local builds and CI skip it.

- If `DIRECT_URL` is missing or pooled, or a migration fails, the build fails and that site keeps its
  previous version.
- So a migration runs on staging when its PR is merged, and on the live database when it's
  released: read each PR's `migration.sql` before merging, and check staging before releasing.
- The migration runs a minute or two before the new code goes live, so the old code briefly runs
  against the new database. Adding tables and columns (nullable or with a default) is safe.
  Renaming or dropping a column, or adding a required one with no default, takes two releases: first
  add the new one and stop using the old one, then drop the old one.
