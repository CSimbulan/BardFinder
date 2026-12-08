# Sessions

A running log of work sessions on BardFinder. A new entry is added every time a PR is merged (newest first).

---

## 2026-12-08 — Repo setup, local test mode, character creation

**Commits:** `e32ba9f`, `6c726d5`, `fa4004c` (pushed directly to `main`, no PR)

### What we did
- **Put the project on GitHub.** Initialized git in the `musicmap` folder, added a `.gitignore` (excludes `node_modules/`, `dist/`, `.env*`, logs), and pushed the whole app to `cregon100/Gig-Finder` (since renamed to `cregon100/BardFinder`).
- **Got the dev server running.** `npm run dev` serves the app at http://localhost:5173.
- **Fixed `npm install`.** `vite-plugin-pwa` 0.20 didn't support Vite 6, so fresh installs failed with a peer-dependency conflict. Bumped it to `^0.21.2`.
- **Added a local test mode (`npm run dev:local`).** Runs the app against the Firebase emulators (Auth + in-memory Firestore) using the offline-only project `demo-bardfinder`, so it can never touch real data. Each "Continue with Google" click signs in a brand-new fake user; everything is wiped when the emulators stop. Emulator dashboard at http://localhost:4000. Needs Java 21+.
  - Files: `firebase.json`, `src/lib/firebase.js` (emulator switch), `src/lib/AuthContext.jsx` (fake sign-in in emulator mode), `package.json` scripts, README section.
- **New users now create a character first.** The two-step wizard (Name Your Bard → Customize Your Look) already existed at `/character` but nothing routed to it. `src/App.jsx` now redirects any signed-in user without `character_created` to `/character` before the rest of the app.

### Stack (as reviewed)
React 18 + Vite 6, React Router 6, Tailwind 3, Leaflet/React-Leaflet (Stadia Maps tiles), date-fns, lucide-react, jsQR, PWA via vite-plugin-pwa. Backend is entirely Firebase (`gig-finder-a0678`): Google Auth, Firestore (15 collections), Storage (initialized, unused).

### Known issues / next up
- QR code images use the retired Google Chart API — likely broken; swap for the `qrcode` package.
- Stadia Maps tiles need an account/registered domain once deployed off localhost.
- `src/lib/ticketmaster.js` is unused; Stripe is a placeholder only.
- Several pages read `src/data/mockData.js` while others read Firestore — data can disagree between screens.
- Firestore security rules: confirm they're not still in test mode before real users.
- App name is inconsistent ("BardFinder" vs "MusicMap Toronto" in `vite.config.js` / README).
- No linter, formatter, or tests yet.
