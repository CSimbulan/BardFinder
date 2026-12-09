// src/lib/firebase.js
// ─────────────────────────────────────────────────────────────
// SETUP INSTRUCTIONS:
// 1. Go to https://console.firebase.google.com
// 2. Create a new project called "musicmap-toronto"
// 3. Add a Web App, copy the firebaseConfig below
// 4. Enable Authentication → Google sign-in
// 5. Enable Firestore Database (start in test mode)
// 6. Replace the placeholder values below with your real config
// ─────────────────────────────────────────────────────────────

import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'

// `npm run dev:local` runs Vite in "emulator" mode: the app talks to the local
// in-memory Auth + Firestore emulators instead of the real project. Data is
// wiped every time the emulators stop.
export const USE_EMULATORS = import.meta.env.MODE === 'emulator'

const realConfig = {
  apiKey: "AIzaSyAOPKWy8ZC8EygdMjNDn-iUbo13deilp7s",
  authDomain: "gig-finder-a0678.firebaseapp.com",
  projectId: "gig-finder-a0678",
  storageBucket: "gig-finder-a0678.firebasestorage.app",
  messagingSenderId: "321697931872",
  appId: "1:321697931872:web:ce5589b15381a4d8f7d905",
  measurementId: "G-7WSDQKTWZ0"
}

// "demo-" project IDs are offline-only, so emulator mode can never reach real data.
const emulatorConfig = {
  apiKey: 'demo-key',
  authDomain: 'demo-bardfinder.firebaseapp.com',
  projectId: 'demo-bardfinder',
  storageBucket: 'demo-bardfinder.appspot.com',
  appId: 'demo-app',
}

const app = initializeApp(USE_EMULATORS ? emulatorConfig : realConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)

if (USE_EMULATORS) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8085)
  console.info('[BardFinder] Using local Firebase emulators (in-memory data)')
}

export const storage = getStorage(app)
export const googleProvider = new GoogleAuthProvider()
