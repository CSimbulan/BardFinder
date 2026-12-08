// ── Venue claiming + hosting request system ───────────────
import { db } from './firebase'
import {
  collection, addDoc, updateDoc, getDoc, getDocs,
  doc, query, where, serverTimestamp, orderBy
} from 'firebase/firestore'

// ── VENUE CLAIMING ────────────────────────────────────────

export async function claimVenue(userId, venueId, data) {
  // Check not already claimed
  const existing = query(collection(db,'venue_claims'), where('venue_id','==',venueId))
  const snap = await getDocs(existing)
  if (!snap.empty) {
    const claim = snap.docs[0].data()
    if (claim.status === 'approved') throw new Error('This venue is already claimed')
    if (claim.user_id === userId) throw new Error('You already have a pending claim for this venue')
  }
  return await addDoc(collection(db,'venue_claims'), {
    venue_id:    venueId,
    user_id:     userId,
    contact_name: data.contact_name,
    contact_email: data.contact_email,
    contact_phone: data.contact_phone,
    role:        data.role, // owner/manager/booker
    status:      'pending',
    created_at:  serverTimestamp(),
  })
}

export async function getVenueClaim(venueId) {
  const q = query(collection(db,'venue_claims'), where('venue_id','==',venueId), where('status','==','approved'))
  const snap = await getDocs(q)
  if (snap.empty) return null
  return { id: snap.docs[0].id, ...snap.docs[0].data() }
}

export async function getUserVenueClaims(userId) {
  const q = query(collection(db,'venue_claims'), where('user_id','==',userId), where('status','==','approved'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id:d.id, ...d.data() }))
}

export async function getAllPendingClaims() {
  const q = query(collection(db,'venue_claims'), where('status','==','pending'), orderBy('created_at','desc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id:d.id, ...d.data() }))
}

export async function approveClaim(claimId) {
  await updateDoc(doc(db,'venue_claims',claimId), { status:'approved', approved_at: serverTimestamp() })
}

export async function rejectClaim(claimId, reason) {
  await updateDoc(doc(db,'venue_claims',claimId), { status:'rejected', rejection_reason: reason })
}

// ── HOSTING REQUESTS (band → venue) ──────────────────────

export async function submitHostingRequest(userId, venueId, eventId, data) {
  // Check not already requested
  const existing = query(
    collection(db,'hosting_requests'),
    where('event_id','==',eventId),
    where('venue_id','==',venueId)
  )
  const snap = await getDocs(existing)
  if (!snap.empty) throw new Error('You already requested this venue for this event')

  return await addDoc(collection(db,'hosting_requests'), {
    user_id:      userId,
    venue_id:     venueId,
    event_id:     eventId,
    event_name:   data.event_name,
    event_date:   data.event_date,
    artist_name:  data.artist_name,
    genre:        data.genre,
    spotify_url:  data.spotify_url || null,
    instagram:    data.instagram   || null,
    message:      data.message     || null,
    status:       'pending', // pending | approved | declined
    created_at:   serverTimestamp(),
  })
}

export async function getVenueHostingRequests(venueId) {
  const q = query(collection(db,'hosting_requests'), where('venue_id','==',venueId), orderBy('created_at','desc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id:d.id, ...d.data() }))
}

export async function getVenueHostingRequestCount(venueId) {
  const q = query(collection(db,'hosting_requests'), where('venue_id','==',venueId), where('status','==','pending'))
  const snap = await getDocs(q)
  return snap.size
}

export async function getUserHostingRequests(userId) {
  const q = query(collection(db,'hosting_requests'), where('user_id','==',userId), orderBy('created_at','desc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id:d.id, ...d.data() }))
}

export async function approveHostingRequest(requestId) {
  await updateDoc(doc(db,'hosting_requests',requestId), {
    status: 'approved',
    approved_at: serverTimestamp(),
  })
}

export async function declineHostingRequest(requestId, reason) {
  await updateDoc(doc(db,'hosting_requests',requestId), {
    status: 'declined',
    decline_reason: reason || null,
  })
}

// ── OPEN SLOTS (venue posts, bands apply) ─────────────────

export async function postOpenSlot(venueId, userId, data) {
  return await addDoc(collection(db,'open_slots'), {
    venue_id:    venueId,
    posted_by:   userId,
    title:       data.title,       // e.g. "Opening Act Wanted"
    date:        data.date,
    genres:      data.genres || [],
    pay:         data.pay || null,  // e.g. "$150" or "door split"
    description: data.description || null,
    status:      'open',           // open | filled | cancelled
    applicants:  [],
    created_at:  serverTimestamp(),
  })
}

export async function getVenueOpenSlots(venueId) {
  const q = query(collection(db,'open_slots'), where('venue_id','==',venueId), where('status','==','open'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id:d.id, ...d.data() }))
}

export async function getAllOpenSlots() {
  const q = query(collection(db,'open_slots'), where('status','==','open'), orderBy('date','asc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id:d.id, ...d.data() }))
}

export async function applyToOpenSlot(slotId, userId, data) {
  const ref = doc(db,'open_slots',slotId)
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error('Slot not found')
  const current = snap.data().applicants || []
  if (current.find(a => a.user_id === userId)) throw new Error('Already applied')
  await updateDoc(ref, {
    applicants: [...current, {
      user_id:     userId,
      artist_name: data.artist_name,
      spotify_url: data.spotify_url || null,
      message:     data.message     || null,
      applied_at:  new Date().toISOString(),
    }]
  })
}
