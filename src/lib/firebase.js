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
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: "AIzaSyAOPKWy8ZC8EygdMjNDn-iUbo13deilp7s",
  authDomain: "gig-finder-a0678.firebaseapp.com",
  projectId: "gig-finder-a0678",
  storageBucket: "gig-finder-a0678.firebasestorage.app",
  messagingSenderId: "321697931872",
  appId: "1:321697931872:web:ce5589b15381a4d8f7d905",
  measurementId: "G-7WSDQKTWZ0"
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)
export const googleProvider = new GoogleAuthProvider()
