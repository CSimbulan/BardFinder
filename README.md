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
│   └── AuthContext.jsx  ← Auth + profile state
└── data/
    └── mockData.js      ← Toronto venues + events
```

---

## Adding Real Venue Data

Edit `src/data/mockData.js` to add/edit Toronto venues and events. Each venue needs:
- `latitude` and `longitude` (get from Google Maps)
- `venue_type`: `bar | club | concert_hall | restaurant | outdoor_space | cafe | theater`
- `qr_points`: how many points scanning earns (10/25/50)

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
