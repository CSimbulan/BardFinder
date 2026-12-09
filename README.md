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
saved to Firestore by `scripts/sync-venues.mjs`:

- **Which places:** bars, pubs, nightclubs, music venues, beer gardens, concert halls and theatres
  (except comedy clubs and cinemas) in the City of Toronto, plus anything tagged `live_music=yes`.
- **`venues/{id}`:** one document per venue: name, location, address, type, phone, website, Instagram and
  `opening_hours` (OpenStreetMap's format, e.g. `Mo-Sa 16:00-02:00`). The 33 hand-picked venues in
  `src/data/mockData.js` keep their ids (`v1`…`v33`), so QR codes and events still work.
  The sync only ever writes OpenStreetMap fields: `qr_points`, `is_supporter`, `special_offers`,
  `owner_uid`, `hours_override`, `hidden` and `google_place_id` are the app's own and are never touched.
  Venues that disappear from OpenStreetMap get `active: false` instead of being deleted.
- **`venue_index/toronto`:** a compact list of every venue, so the map loads them all in one read.
- Until the first sync has run, the app falls back to the hardcoded list in `mockData.js`.
- Missing or wrong details? Fix them on [openstreetmap.org](https://www.openstreetmap.org) and they arrive
  with the next sync.

Run the sync:

```bash
npm run sync:venues:dry    # fetch and report only; writes nothing
npm run sync:venues:local  # write to the local emulator (start `npm run dev:local` first)
npm run sync:venues        # write to the real project (needs GOOGLE_APPLICATION_CREDENTIALS)
```

**Weekly refresh:** `.github/workflows/sync-venues.yml` runs the sync every Monday (and from
**Actions → Sync venues → Run workflow**). It needs a repository secret named `FIREBASE_SERVICE_ACCOUNT`
holding a service-account key: Firebase console → ⚙️ Project settings → **Service accounts** →
**Generate new private key**, then GitHub → **Settings → Secrets and variables → Actions → New repository
secret**, paste the whole file's contents, save, and delete the downloaded file. Never commit the key.

---

## QR Code Check-ins

Each venue QR code should encode the string:

```
musicmap:venue:VENUE_ID
```

For example, The Horseshoe Tavern = `musicmap:venue:v1`

Generate QR codes at [https://qr.io](https://qr.io) — print and place at venues.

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
