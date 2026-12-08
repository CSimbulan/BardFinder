// Venue data for the app, from Firestore:
//   venue_index/toronto  compact list of every venue (one read, shared by every page)
//   venues/{id}          full details for one venue
// Both are written by scripts/sync-venues.mjs (OpenStreetMap). Until the first sync has run,
// the hardcoded list in src/data/mockData.js is used instead.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import { TORONTO_VENUES } from '../data/mockData'
import { getOpenStatus, venueHours } from './openingHours'

export { venueHours }

const INDEX_PATH = ['venue_index', 'toronto']

// Index entries are abbreviated to stay small; expand them to the venue shape pages use.
function fromIndex(entry) {
  return {
    id: entry.id,
    name: entry.n,
    latitude: entry.lat,
    longitude: entry.lng,
    venue_type: entry.t,
    address: entry.a || '',
    website: entry.w || '',
    opening_hours: entry.oh || null,
    is_supporter: !!entry.sup,
    qr_points: entry.pts,
  }
}

// ── Shared index subscription ───────────────────────────────
// One Firestore listener for the whole app, started by the first component that needs venues
// and kept open while the app runs, however many pages and cards read it.
let indexState = { venues: TORONTO_VENUES, loading: true, source: 'mock' }
const listeners = new Set()
let started = false

function setIndexState(next) {
  indexState = next
  listeners.forEach((l) => l())
}

function startIndexListener() {
  if (started) return
  started = true
  const fallback = (why) => {
    if (why) console.info(`[BardFinder] ${why}; showing the built-in venue list.`)
    setIndexState({ venues: TORONTO_VENUES, loading: false, source: 'mock' })
  }
  onSnapshot(
    doc(db, ...INDEX_PATH),
    (snap) => {
      const list = snap.exists() ? snap.data().venues : null
      if (Array.isArray(list) && list.length) {
        setIndexState({ venues: list.map(fromIndex), loading: false, source: 'firestore' })
      } else {
        fallback('No venue index in Firestore yet (run `npm run sync:venues`)')
      }
    },
    (err) => fallback(`Could not load venues from Firestore (${err.message})`)
  )
}

function subscribeIndex(listener) {
  startIndexListener()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Every venue. { venues, loading, source: 'firestore' | 'mock' }
export function useVenueIndex() {
  return useSyncExternalStore(subscribeIndex, () => indexState)
}

// Every venue plus a lookup by id: { venues, venueMap, loading, source }
export function useVenueLookup() {
  const state = useVenueIndex()
  const venueMap = useMemo(() => Object.fromEntries(state.venues.map((v) => [v.id, v])), [state.venues])
  return { ...state, venueMap }
}

// ── One venue ───────────────────────────────────────────────
// Full details. { venue, loading }: venue is null when it doesn't exist or is hidden.
export function useVenue(id) {
  const [state, setState] = useState({ venue: null, loading: true })

  useEffect(() => {
    if (!id) {
      setState({ venue: null, loading: false })
      return undefined
    }
    const mock = TORONTO_VENUES.find((v) => v.id === id) || null
    setState({ venue: null, loading: true })
    return onSnapshot(
      doc(db, 'venues', id),
      (snap) => {
        const venue = snap.exists() ? { ...snap.data(), id: snap.id } : mock
        setState({ venue: venue && venue.hidden ? null : venue, loading: false })
      },
      () => setState({ venue: mock, loading: false })
    )
  }, [id])

  return state
}

// ── Helpers ─────────────────────────────────────────────────
// Check-in points when a venue has no qr_points of its own.
// Keep in step with DEFAULT_POINTS in scripts/lib/osmVenues.mjs.
const DEFAULT_POINTS = { bar:10, pub:10, outdoor_space:10, cafe:10, restaurant:10, other:10, club:25, theater:25, music_venue:25, concert_hall:50 }
export function venuePoints(venue) {
  return venue?.qr_points ?? DEFAULT_POINTS[venue?.venue_type] ?? 10
}

export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// Closest venue within maxMeters of [lat, lng], skipping any for which skip(venue) is true.
export function nearestVenue(venues, [lat, lng], maxMeters, skip = () => false) {
  let best = null
  let bestDistance = Infinity
  for (const v of venues) {
    if (typeof v.latitude !== 'number' || typeof v.longitude !== 'number' || skip(v)) continue
    const d = distanceMeters(lat, lng, v.latitude, v.longitude)
    if (d < maxMeters && d < bestDistance) {
      best = v
      bestDistance = d
    }
  }
  return best
}

// "Open now · closes 2 AM" etc. for a venue; null while loading or when there are no usable hours.
// Re-checks every minute so the label stays right while the page is open.
export function useOpenStatus(venue) {
  const hours = venueHours(venue)
  const [status, setStatus] = useState(null)

  useEffect(() => {
    let cancelled = false
    const update = () => getOpenStatus(hours).then((s) => !cancelled && setStatus(s))
    setStatus(null)
    update()
    const timer = setInterval(update, 60_000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [hours])

  return status
}
