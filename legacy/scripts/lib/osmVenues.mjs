// Turns OpenStreetMap (Overpass API) results into BardFinder venue documents.
// Everything here is pure (no network, no Firestore) so it can be unit-tested.
// scripts/sync-venues.mjs does the fetching and writing.

// City of Toronto in OpenStreetMap / Wikidata.
export const TORONTO_WIKIDATA = 'Q172'

export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'

// Places we treat as likely to have live music.
export function buildOverpassQuery(wikidata = TORONTO_WIKIDATA) {
  return `[out:json][timeout:180];
area["wikidata"="${wikidata}"]->.city;
(
  nwr["amenity"~"^(bar|pub|nightclub|music_venue|biergarten|concert_hall)$"](area.city);
  nwr["amenity"="theatre"]["theatre:genre"!~"comedy"](area.city);
  nwr["live_music"="yes"](area.city);
);
out center tags;`
}

// Never shown, even if tagged live_music=yes.
const EXCLUDED_AMENITIES = new Set(['stripclub', 'brothel', 'karaoke_box', 'swingerclub'])
// Theatres that are really comedy clubs, cinemas or dinner shows.
const EXCLUDED_NAMES = /\b(comedy|cinema|lightbox|second city|yuk yuk'?s|medieval times)\b/i

const AMENITY_TYPES = {
  bar: 'bar',
  biergarten: 'bar',
  pub: 'pub',
  nightclub: 'club',
  music_venue: 'music_venue',
  concert_hall: 'concert_hall',
  theatre: 'theater',
  restaurant: 'restaurant',
  fast_food: 'restaurant',
  food_court: 'restaurant',
  cafe: 'cafe',
  ice_cream: 'cafe',
}

// Check-in points when a venue has no qr_points of its own. Matches PTS in src/pages/Map.jsx.
export const DEFAULT_POINTS = {
  concert_hall: 50,
  club: 25,
  theater: 25,
  music_venue: 25,
  bar: 10,
  pub: 10,
  restaurant: 10,
  cafe: 10,
  outdoor_space: 10,
  other: 10,
}

export function venueTypeFor(tags = {}) {
  // Most Toronto concert halls (Massey Hall, Danforth Music Hall…) are tagged amenity=theatre.
  if (tags.amenity === 'theatre') {
    if (tags['theatre:type'] === 'concert_hall' || /philharmonic|concert|chamber_music|opera/.test(tags['theatre:genre'] || '')) {
      return 'concert_hall'
    }
    if (tags['theatre:type'] === 'amphi') return 'outdoor_space'
    return 'theater'
  }
  if (tags.amenity && AMENITY_TYPES[tags.amenity]) return AMENITY_TYPES[tags.amenity]
  if (['park', 'garden', 'bandstand', 'outdoor_seating'].includes(tags.leisure) || tags.amenity === 'bandstand') {
    return 'outdoor_space'
  }
  return 'other'
}

export function osmDocId(el) {
  return `osm-${el.type}-${el.id}`
}

export function osmKey(osm) {
  return osm ? `${osm.type}/${osm.id}` : null
}

function clean(value) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

export function buildAddress(tags = {}) {
  const street = [clean(tags['addr:housenumber']), clean(tags['addr:street'])].filter(Boolean).join(' ')
  const withUnit = street && clean(tags['addr:unit']) ? `${street}, Unit ${clean(tags['addr:unit'])}` : street
  return withUnit || clean(tags['addr:full'])
}

export function normalizeWebsite(value) {
  const url = clean(value)
  if (!url) return ''
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

// "https://www.instagram.com/horseshoetavern/" or "horseshoetavern" -> "@horseshoetavern"
export function normalizeInstagram(value) {
  const raw = clean(value)
  if (!raw) return ''
  const fromUrl = raw.match(/instagram\.com\/([A-Za-z0-9._]+)/i)
  const handle = (fromUrl ? fromUrl[1] : raw).replace(/^@/, '').replace(/\/+$/, '')
  return /^[A-Za-z0-9._]+$/.test(handle) ? `@${handle}` : ''
}

function liveMusicFlag(value) {
  if (value === 'yes') return true
  if (value === 'no') return false
  return null
}

// One Overpass element -> the venue fields the sync owns. Returns null for things we skip.
export function normalizeElement(el) {
  const tags = el?.tags || {}
  const name = clean(tags.name)
  if (!name) return null
  if (EXCLUDED_AMENITIES.has(tags.amenity)) return null
  if (tags.amenity === 'theatre' && EXCLUDED_NAMES.test(name)) return null

  const latitude = el.lat ?? el.center?.lat
  const longitude = el.lon ?? el.center?.lon
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null

  return {
    id: osmDocId(el),
    name,
    latitude: round6(latitude),
    longitude: round6(longitude),
    address: buildAddress(tags),
    venue_type: venueTypeFor(tags),
    osm_amenity: tags.amenity || tags.leisure || null,
    live_music: liveMusicFlag(tags.live_music),
    opening_hours: clean(tags.opening_hours) || null,
    phone: clean(tags.phone) || clean(tags['contact:phone']),
    website: normalizeWebsite(tags.website || tags['contact:website'] || tags.url),
    instagram: normalizeInstagram(tags['contact:instagram'] || tags.instagram),
    osm: { type: el.type, id: el.id },
  }
}

function round6(n) {
  return Math.round(n * 1e6) / 1e6
}

// Distance in metres between two lat/lng points.
export function distanceMeters(a, b) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(b.latitude - a.latitude)
  const dLng = toRad(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// "The Horseshoe Tavern" -> "horseshoe tavern", "Lee's Palace" -> "lees palace"
export function normalizeName(name) {
  return clean(name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/^the\s+/, '')
    .trim()
}

export function namesMatch(a, b) {
  const x = normalizeName(a)
  const y = normalizeName(b)
  if (!x || !y) return false
  if (x === y) return true
  const [shorter, longer] = x.length <= y.length ? [x, y] : [y, x]
  return shorter.length >= 4 && (` ${longer} `).includes(` ${shorter} `)
}

const FILLER_WORDS = new Set(['and', 'bar', 'the', 'of', 'cafe', 'pub', 'tavern', 'hall', 'club', 'lounge', 'restaurant'])

// Share of distinctive words two names have in common, e.g.
// "Rex Hotel Jazz Bar" vs "Rex Jazz & Blues Bar" -> {rex, jazz} of {rex, hotel, jazz, blues} = 0.5
export function nameSimilarity(a, b) {
  const words = (s) => new Set(normalizeName(s).split(' ').filter((w) => w && !FILLER_WORDS.has(w)))
  const x = words(a)
  const y = words(b)
  if (!x.size || !y.size) return 0
  const shared = [...x].filter((w) => y.has(w)).length
  return shared / new Set([...x, ...y]).size
}

export const CURATED_MATCH_METERS = 150
// Looser name matches only count when the two points are this close.
export const CURATED_FUZZY_METERS = 75

// Finds the hand-picked venue (v1…v33) that an OSM venue is, if any: same name, close by.
export function matchCurated(venue, curated, maxMeters = CURATED_MATCH_METERS) {
  let best = null
  let bestDistance = Infinity
  for (const candidate of curated) {
    if (typeof candidate.latitude !== 'number' || typeof candidate.longitude !== 'number') continue
    const d = distanceMeters(venue, candidate)
    const ok =
      (namesMatch(venue.name, candidate.name) && d <= maxMeters) ||
      (nameSimilarity(venue.name, candidate.name) >= 0.5 && d <= CURATED_FUZZY_METERS)
    if (ok && d < bestDistance) {
      best = candidate
      bestDistance = d
    }
  }
  return best
}

// OSM sometimes has the same bar twice (a node and the building outline). Keep the richer one.
export function dedupeVenues(venues, maxMeters = 60) {
  const richness = (v) =>
    [v.address, v.opening_hours, v.phone, v.website, v.instagram].filter(Boolean).length +
    (v.osm?.type === 'node' ? 0.5 : 0)
  const kept = []
  const sorted = [...venues].sort((a, b) => richness(b) - richness(a) || a.id.localeCompare(b.id))
  for (const venue of sorted) {
    // Same spot and the same or a contained name ("Rock N' Horse" / "Rock 'N' Horse Saloon").
    const duplicate = kept.some((k) => namesMatch(k.name, venue.name) && distanceMeters(k, venue) <= maxMeters)
    if (!duplicate) kept.push(venue)
  }
  return kept.sort((a, b) => a.id.localeCompare(b.id))
}

export function normalizeOverpass(json) {
  const venues = (json?.elements || []).map(normalizeElement).filter(Boolean)
  return dedupeVenues(venues)
}

function dropEmpty(fields) {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== '' && v !== null && v !== undefined))
}

export function isCurated(doc) {
  return doc.source === 'seed' || /^v\d+$/.test(doc.id)
}

// Decides what to write. `existing` is every current venues/{id} doc as {id, ...data}.
// Returns synced-field writes keyed by doc id, which docs to deactivate, and a report.
export function planSync(osmVenues, existing) {
  const byOsmKey = new Map()
  const curatedPool = []
  for (const doc of existing) {
    const key = osmKey(doc.osm)
    if (key) byOsmKey.set(key, doc.id)
    // Only the hand-picked seed venues are merged with OSM. Venues people registered
    // themselves (registerVenue in src/lib/events.js) are left alone.
    else if (isCurated(doc)) curatedPool.push(doc)
  }

  const usedCurated = new Set()
  const writes = []
  const matchedCurated = []
  const added = []
  const existingById = new Map(existing.map((d) => [d.id, d]))

  for (const venue of osmVenues) {
    const { id: osmId, ...osmFields } = venue
    let docId = byOsmKey.get(osmKey(venue.osm))
    if (!docId) {
      const curated = matchCurated(venue, curatedPool.filter((c) => !usedCurated.has(c.id)))
      if (curated) {
        usedCurated.add(curated.id)
        matchedCurated.push({ id: curated.id, name: curated.name, osmName: venue.name })
        docId = curated.id
      }
    }
    docId = docId || osmId
    const target = existingById.get(docId)
    if (!target) added.push(docId)
    // Hand-picked venues keep their own name, and their phone/website/etc. where OSM has nothing.
    let fields = osmFields
    if (target && isCurated(target)) {
      const { name, ...rest } = dropEmpty(osmFields)
      fields = target.name ? rest : { name, ...rest }
    }
    writes.push({ id: docId, data: { ...fields, source: 'osm', active: true, approved: true } })
  }

  const seenKeys = new Set(osmVenues.map((v) => osmKey(v.osm)))
  const deactivate = existing
    .filter((d) => d.osm && d.active !== false && !seenKeys.has(osmKey(d.osm)))
    .map((d) => d.id)

  const unmatchedCurated = curatedPool
    .filter((c) => !usedCurated.has(c.id))
    .map((c) => ({ id: c.id, name: c.name }))

  return { writes, deactivate, matchedCurated, unmatchedCurated, added }
}

// The compact list the map loads in one read (venue_index/toronto).
export function buildIndex(venueDocs) {
  return venueDocs
    .filter((v) => v.active !== false && !v.hidden && v.approved !== false)
    .filter((v) => typeof v.latitude === 'number' && typeof v.longitude === 'number')
    .map((v) => {
      const type = v.venue_type || 'other'
      const entry = {
        id: v.id,
        n: v.name,
        lat: round6(v.latitude),
        lng: round6(v.longitude),
        t: type,
        pts: v.qr_points ?? DEFAULT_POINTS[type] ?? 10,
      }
      if (v.address) entry.a = v.address
      if (v.website) entry.w = v.website
      const hours = v.hours_override || v.opening_hours
      if (hours) entry.oh = hours
      if (v.is_supporter) entry.sup = true
      return entry
    })
    .sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))
}

export function summarize(osmVenues) {
  const byType = {}
  let withHours = 0
  for (const v of osmVenues) {
    byType[v.venue_type] = (byType[v.venue_type] || 0) + 1
    if (v.opening_hours) withHours++
  }
  return { total: osmVenues.length, withHours, byType }
}
