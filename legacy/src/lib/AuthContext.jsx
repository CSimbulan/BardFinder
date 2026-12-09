import React, { createContext, useContext, useEffect, useState } from 'react'
import { auth, googleProvider, db, USE_EMULATORS } from './firebase'
import { signInWithPopup, signInWithCredential, GoogleAuthProvider, signOut, onAuthStateChanged } from 'firebase/auth'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser)
      if (firebaseUser) {
        await loadOrCreateProfile(firebaseUser)
      } else {
        setProfile(null)
      }
      setLoading(false)
    })
    return unsub
  }, [])

  const loadOrCreateProfile = async (firebaseUser) => {
    const ref = doc(db, 'profiles', firebaseUser.uid)
    const snap = await getDoc(ref)
    if (snap.exists()) {
      setProfile({ id: snap.id, ...snap.data() })
    } else {
      const newProfile = {
        uid: firebaseUser.uid,
        username: firebaseUser.displayName || 'Music Explorer',
        email: firebaseUser.email,
        avatar_style: 'default',
        favorite_genres: [],
        points: 0,
        coins: 0,
        owned_items: [],
        equipped_items: {},
        total_events_attended: 0,
        level: 1,
        is_premium: false,
        city: 'toronto',
        created_at: serverTimestamp(),
      }
      await setDoc(ref, newProfile)
      setProfile({ id: firebaseUser.uid, ...newProfile })
    }
  }

  // Emulator mode: every click signs in a brand-new fake Google user, with no
  // pop-up. The Auth emulator accepts an unsigned JSON "ID token".
  const loginAsFakeGoogleUser = () => {
    const n = Math.floor(1000 + Math.random() * 9000)
    const token = JSON.stringify({
      sub: `test-${Date.now()}-${n}`,
      email: `tester${n}@example.com`,
      email_verified: true,
      name: `Test Bard ${n}`,
    })
    return signInWithCredential(auth, GoogleAuthProvider.credential(token))
  }

  const loginWithGoogle = () => USE_EMULATORS
    ? loginAsFakeGoogleUser()
    : signInWithPopup(auth, googleProvider)

  const logout = () => signOut(auth)

  const updateProfile = async (data) => {
    if (!user) return
    const ref = doc(db, 'profiles', user.uid)
    await setDoc(ref, data, { merge: true })
    setProfile(prev => ({ ...prev, ...data }))
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, loginWithGoogle, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
