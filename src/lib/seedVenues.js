// Run this ONCE to seed your Firebase Firestore with all 33 Toronto venues
// Go to http://localhost:5173/admin then click "Seed Venues to Firebase"
// After seeding, the app reads from Firestore instead of mockData

import { db } from './firebase'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { TORONTO_VENUES } from '../data/mockData'

export async function seedVenuesToFirebase(onProgress) {
  const results = { success: 0, failed: 0, errors: [] }

  for (let i = 0; i < TORONTO_VENUES.length; i++) {
    const venue = TORONTO_VENUES[i]
    try {
      await setDoc(doc(db, 'venues', venue.id), {
        ...venue,
        approved: true, // pre-approved since we verified them
        source: 'seed',
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      })
      results.success++
      onProgress?.(`✅ ${venue.name} (${i + 1}/${TORONTO_VENUES.length})`)
    } catch (e) {
      results.failed++
      results.errors.push(`❌ ${venue.name}: ${e.message}`)
      onProgress?.(`❌ Failed: ${venue.name}`)
    }
    // Small delay to avoid rate limiting
    await new Promise(r => setTimeout(r, 100))
  }

  return results
}
