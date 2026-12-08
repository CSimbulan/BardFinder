// Event and venue management with Firebase
import { db } from './firebase'
import {
  collection, doc, addDoc, updateDoc, getDoc, getDocs,
  query, where, orderBy, serverTimestamp, deleteDoc
} from 'firebase/firestore'

// ── VENUES ──────────────────────────────────────────────
export async function registerVenue(userId, data) {
  const ref = await addDoc(collection(db, 'venues'), {
    ...data,
    owner_uid: userId,
    approved: false, // admin must approve
    created_at: serverTimestamp(),
  })
  return ref.id
}

export async function getApprovedVenues() {
  const q = query(collection(db, 'venues'), where('approved', '==', true))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getUserVenues(userId) {
  const q = query(collection(db, 'venues'), where('owner_uid', '==', userId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

// ── MASTER EVENTS ────────────────────────────────────────
function generateCode(length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

export async function createMasterEvent(userId, data) {
  const inviteCode = generateCode(6)
  const ref = await addDoc(collection(db, 'master_events'), {
    ...data,
    promoter_uid: userId,
    invite_code: inviteCode,
    status: 'active',
    created_at: serverTimestamp(),
  })
  return { id: ref.id, inviteCode }
}

export async function getMasterEvent(eventId) {
  const snap = await getDoc(doc(db, 'master_events', eventId))
  if (!snap.exists()) return null
  return { id: snap.id, ...snap.data() }
}

export async function getTodayMasterEvents() {
  const today = new Date().toISOString().split('T')[0]
  const q = query(collection(db, 'master_events'), where('date', '==', today), where('status', '==', 'active'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getAllMasterEvents(userId) {
  const q = query(collection(db, 'master_events'), where('promoter_uid', '==', userId), orderBy('created_at', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

// ── BAND SLOTS (lineup requests) ────────────────────────
export async function requestToJoinEvent(userId, eventId, data, inviteCode = null) {
  // Check invite code if provided
  if (inviteCode) {
    const event = await getMasterEvent(eventId)
    if (!event) throw new Error('Event not found')
    if (event.invite_code !== inviteCode.toUpperCase()) throw new Error('Invalid invite code')
  }

  // Check not already requested
  const existing = query(
    collection(db, 'band_slots'),
    where('event_id', '==', eventId),
    where('artist_uid', '==', userId)
  )
  const existingSnap = await getDocs(existing)
  if (!existingSnap.empty) throw new Error('You already requested to join this event')

  // Pull the artist's music links from their artist profile, if they have one
  let musicLinks = {}
  try {
    const artistSnap = await getDoc(doc(db, 'artists', userId))
    if (artistSnap.exists()) {
      const a = artistSnap.data()
      musicLinks = {
        spotify: a.spotify || '',
        apple_music: a.apple_music || '',
        bandcamp: a.bandcamp || '',
        soundcloud: a.soundcloud || '',
        instagram: a.instagram || '',
        website: a.website || '',
      }
    }
  } catch (e) { /* no artist profile yet, that's fine */ }

  const ref = await addDoc(collection(db, 'band_slots'), {
    event_id: eventId,
    artist_uid: userId,
    artist_name: data.artist_name,
    genre: data.genre,
    set_time: data.set_time,
    set_length: data.set_length || 45,
    status: 'pending', // pending | approved | rejected
    invite_code_used: inviteCode || null,
    music_links: musicLinks,
    created_at: serverTimestamp(),
  })
  return ref.id
}

export async function inviteArtistToEvent(eventId, artistUid, artistName) {
  // Pull the artist's music links so they're attached even before they accept
  let musicLinks = {}
  try {
    const artistSnap = await getDoc(doc(db, 'artists', artistUid))
    if (artistSnap.exists()) {
      const a = artistSnap.data()
      musicLinks = {
        spotify: a.spotify || '',
        apple_music: a.apple_music || '',
        bandcamp: a.bandcamp || '',
        soundcloud: a.soundcloud || '',
        instagram: a.instagram || '',
        website: a.website || '',
      }
    }
  } catch (e) { /* no artist profile yet, that's fine */ }

  // Promoter directly invites a registered artist
  const ref = await addDoc(collection(db, 'band_slots'), {
    event_id: eventId,
    artist_uid: artistUid,
    artist_name: artistName,
    genre: '',
    set_time: '',
    set_length: 45,
    status: 'invited', // invited = promoter sent invite, artist hasn't accepted yet
    invite_code_used: null,
    music_links: musicLinks,
    created_at: serverTimestamp(),
  })
  return ref.id
}

export async function respondToInvite(slotId, accept, data = {}) {
  await updateDoc(doc(db, 'band_slots', slotId), {
    status: accept ? 'approved' : 'rejected',
    genre: data.genre || '',
    set_time: data.set_time || '',
    set_length: data.set_length || 45,
    responded_at: serverTimestamp(),
  })
}

export async function approveSlot(slotId) {
  await updateDoc(doc(db, 'band_slots', slotId), { status: 'approved' })
}

export async function rejectSlot(slotId) {
  await updateDoc(doc(db, 'band_slots', slotId), { status: 'rejected' })
}

export async function getEventLineup(eventId) {
  const q = query(
    collection(db, 'band_slots'),
    where('event_id', '==', eventId),
    where('status', '==', 'approved'),
    orderBy('set_time')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getPendingSlots(eventId) {
  const q = query(
    collection(db, 'band_slots'),
    where('event_id', '==', eventId),
    where('status', 'in', ['pending', 'invited'])
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getMyInvites(userId) {
  const q = query(
    collection(db, 'band_slots'),
    where('artist_uid', '==', userId),
    where('status', '==', 'invited')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

// ── ARTISTS ─────────────────────────────────────────────
export async function registerArtist(userId, data) {
  const ref = doc(db, 'artists', userId)
  await updateDoc(ref, { ...data, is_artist: true }).catch(async () => {
    const { setDoc } = await import('firebase/firestore')
    await setDoc(ref, { ...data, uid: userId, is_artist: true, created_at: serverTimestamp() })
  })
}

export async function searchArtists(searchTerm) {
  const snap = await getDocs(collection(db, 'artists'))
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(a => a.artist_name?.toLowerCase().includes(searchTerm.toLowerCase()))
    .slice(0, 10)
}
