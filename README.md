# 🎵 MusicMap Toronto

A Pokémon GO-style gamified music discovery app for Toronto.

## Features

- 🗺️ Rotatable live map of Toronto music venues
- 🎤 QR code check-ins at venues to earn points
- 👕 Pixel art avatar with customizable gear
- 🛍️ In-game store (points + real money items)
- 🏆 Achievement system
- 📱 PWA — installable on iPhone/Android

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Set up Firebase

1. Go to [https://console.firebase.google.com](https://console.firebase.google.com)
2. Click **Add project** → name it `musicmap-toronto`
3. In your project, click **Add app** → choose **Web** → register it
4. Copy the `firebaseConfig` object
5. Open `src/lib/firebase.js` and paste your config values

**Enable services:**

- **Authentication** → Sign-in method → Enable **Google**
- **Firestore Database** → Create database → Start in **test mode**

### 3. Run the app

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

### Test locally with a throwaway database

```bash
npm run dev:local
```

Runs the app against the Firebase **emulators** (fake Auth + in-memory Firestore) instead of the real project. Every click on "Continue with Google" signs in a brand-new fake user, and all data is wiped when you stop it. Browse/edit the fake data at [http://localhost:4000](http://localhost:4000).

Requires **Java 21+** on your PATH (e.g. `winget install EclipseAdoptium.Temurin.21.JDK`).

---

## Project Structure

```
src/
├── pages/
│   ├── Map.jsx          ← Rotatable Pokémon GO map
│   ├── Discover.jsx     ← Browse all events
│   ├── MyEvents.jsx     ← Your tracked shows
│   ├── Store.jsx        ← Avatar gear shop
│   ├── Profile.jsx      ← Pixel avatar + stats
│   ├── Achievements.jsx ← Trophy room
│   ├── Settings.jsx     ← Account settings
│   ├── Venue.jsx        ← Venue detail page
│   └── Onboarding.jsx   ← Login screen
├── components/
│   ├── Layout.jsx       ← Bottom nav
│   ├── avatar/
│   │   └── PixelAvatar.jsx  ← Pixel art character
│   └── map/
│       ├── VenueMarker.jsx
│       ├── UserAvatarMarker.jsx
│       └── QRScanner.jsx
├── lib/
│   ├── firebase.js      ← ⚠️ Add your config here
│   ├── venues.js        ← Venue data from Firestore (map + venue page)
│   ├── openingHours.js  ← "Open now · closes 2 AM" from OSM hours
│   └── AuthContext.jsx  ← Auth + profile state
└── data/
    └── mockData.js      ← Hand-picked venues + sample events
scripts/
└── sync-venues.mjs      ← OpenStreetMap → Firestore venue sync
```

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
**Actions → Sync venues → Run workflow**) once the rebuild is on `main`. It needs a repository secret
named `DATABASE_URL` holding the production database's connection string (set up at the switch-over).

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
`TICKETMASTER_IMPORT` = `on`. `.github/workflows/sync-events.yml` then runs daily once the rebuild is on
`main`.

---

## QR Code Check-ins

Admins open a venue's printable QR code from its page (**Venue QR Code**, at `/venue/<id>/qr`). Each code
holds the venue's id and a random secret (`bardfinder:checkin:<id>:<secret>`), so codes can't be made up
from a venue id. Make someone an admin with `npm run admin:grant -- <email or username>`; with
`npm run dev:local`, tick **Sign in as an admin** on the dev sign-in form.

---

## Deploying

### Firebase Hosting (free)

```bash
npm run build
npm install -g firebase-tools
firebase login
firebase init hosting  # set public dir to "dist"
firebase deploy
```

### Or Vercel (even easier)

```bash
npm install -g vercel
vercel
```

---

## Expanding to Other Cities

1. Add a `city` field to venues in `mockData.js`
2. Add a city selector in `Settings.jsx`
3. Filter venues/events by `profile.city`

The architecture is already set up for this — user profiles have a `city` field.

---

## Coming Soon / Your Roadmap

- [ ] Stripe integration for real-money store items
- [ ] Push notifications for nearby shows
- [ ] Custom 3D avatar model uploads
- [ ] Social features (see friends on map)
- [ ] Venue admin dashboard (add their own events)
- [ ] Real-time Firestore event updates
