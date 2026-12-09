import { describe, it, expect } from 'vitest'
import {
  buildOverpassQuery,
  normalizeElement,
  normalizeOverpass,
  normalizeInstagram,
  buildAddress,
  matchCurated,
  namesMatch,
  nameSimilarity,
  planSync,
  buildIndex,
  venueTypeFor,
  summarize,
} from './osmVenues.mjs'

const node = (id, tags, lat = 43.649, lon = -79.396) => ({ type: 'node', id, lat, lon, tags })

describe('buildOverpassQuery', () => {
  it('targets the City of Toronto and asks for centres of buildings', () => {
    const q = buildOverpassQuery()
    expect(q).toContain('"wikidata"="Q172"')
    expect(q).toContain('nightclub')
    expect(q).toContain('live_music')
    expect(q).toContain('"theatre:genre"!~"comedy"')
    expect(q).toContain('out center tags')
  })
})

describe('venueTypeFor', () => {
  it.each([
    [{ amenity: 'bar' }, 'bar'],
    [{ amenity: 'biergarten' }, 'bar'],
    [{ amenity: 'pub' }, 'pub'],
    [{ amenity: 'nightclub' }, 'club'],
    [{ amenity: 'music_venue' }, 'music_venue'],
    [{ amenity: 'concert_hall' }, 'concert_hall'],
    [{ amenity: 'theatre' }, 'theater'],
    [{ amenity: 'theatre', 'theatre:genre': 'philharmonic' }, 'concert_hall'],
    [{ amenity: 'theatre', 'theatre:type': 'concert_hall' }, 'concert_hall'],
    [{ amenity: 'theatre', 'theatre:type': 'amphi' }, 'outdoor_space'],
    [{ amenity: 'restaurant', live_music: 'yes' }, 'restaurant'],
    [{ amenity: 'cafe', live_music: 'yes' }, 'cafe'],
    [{ leisure: 'park', live_music: 'yes' }, 'outdoor_space'],
    [{ amenity: 'community_centre', live_music: 'yes' }, 'other'],
  ])('%o -> %s', (tags, type) => {
    expect(venueTypeFor(tags)).toBe(type)
  })
})

describe('normalizeElement', () => {
  it('maps OSM tags to venue fields', () => {
    const v = normalizeElement(
      node(123, {
        amenity: 'bar',
        name: ' The Horseshoe Tavern ',
        'addr:housenumber': '370',
        'addr:street': 'Queen Street West',
        opening_hours: 'Mo-Su 12:00-02:00',
        phone: '+1 416 598 4226',
        website: 'horseshoetavern.com',
        'contact:instagram': 'https://www.instagram.com/horseshoetavern/',
        live_music: 'yes',
      })
    )
    expect(v).toEqual({
      id: 'osm-node-123',
      name: 'The Horseshoe Tavern',
      latitude: 43.649,
      longitude: -79.396,
      address: '370 Queen Street West',
      venue_type: 'bar',
      osm_amenity: 'bar',
      live_music: true,
      opening_hours: 'Mo-Su 12:00-02:00',
      phone: '+1 416 598 4226',
      website: 'https://horseshoetavern.com',
      instagram: '@horseshoetavern',
      osm: { type: 'node', id: 123 },
    })
  })

  it('uses the centre of ways and relations', () => {
    const v = normalizeElement({ type: 'way', id: 9, center: { lat: 43.1, lon: -79.2 }, tags: { amenity: 'pub', name: 'P' } })
    expect(v).toMatchObject({ id: 'osm-way-9', latitude: 43.1, longitude: -79.2, venue_type: 'pub' })
  })

  it('skips unnamed places, excluded amenities and places without a location', () => {
    expect(normalizeElement(node(1, { amenity: 'bar' }))).toBeNull()
    expect(normalizeElement(node(2, { amenity: 'stripclub', name: 'X', live_music: 'yes' }))).toBeNull()
    expect(normalizeElement({ type: 'way', id: 3, tags: { amenity: 'bar', name: 'No centre' } })).toBeNull()
    expect(normalizeElement(node(5, { amenity: 'theatre', name: 'Comedy Club Danforth' }))).toBeNull()
    expect(normalizeElement(node(6, { amenity: 'theatre', name: 'TIFF Lightbox' }))).toBeNull()
    expect(normalizeElement(node(7, { amenity: 'bar', name: 'Comedy Bar' }))).not.toBeNull() // only theatres are filtered by name
  })

  it('leaves missing details empty rather than undefined', () => {
    const v = normalizeElement(node(4, { amenity: 'pub', name: 'Bare Pub' }))
    expect(v).toMatchObject({ address: '', phone: '', website: '', instagram: '', opening_hours: null, live_music: null })
  })
})

describe('small helpers', () => {
  it('builds addresses with units and falls back to addr:full', () => {
    expect(buildAddress({ 'addr:housenumber': '12', 'addr:street': 'Clinton St', 'addr:unit': '2' })).toBe('12 Clinton St, Unit 2')
    expect(buildAddress({ 'addr:full': '1 Front St E' })).toBe('1 Front St E')
    expect(buildAddress({})).toBe('')
  })

  it('normalizes instagram handles', () => {
    expect(normalizeInstagram('@sneakydees')).toBe('@sneakydees')
    expect(normalizeInstagram('instagram.com/elmocambo')).toBe('@elmocambo')
    expect(normalizeInstagram('not a handle!')).toBe('')
  })

  it('matches names loosely', () => {
    expect(namesMatch("Lee's Palace", 'Lees Palace')).toBe(true)
    expect(namesMatch('The Rex Hotel Jazz Bar', 'The Rex Hotel Jazz & Blues Bar')).toBe(false)
    expect(namesMatch('Rex Hotel', 'The Rex Hotel Jazz Bar')).toBe(true)
    expect(namesMatch('Bar', 'Bar Raval')).toBe(false) // too short to match inside a longer name
  })
})

describe('normalizeOverpass', () => {
  it('drops a duplicate of the same bar mapped as a node and a building', () => {
    const json = {
      elements: [
        node(1, { amenity: 'bar', name: 'Rivoli', opening_hours: 'Mo-Su 11:30-02:00' }, 43.64927, -79.39489),
        { type: 'way', id: 2, center: { lat: 43.6493, lon: -79.3950 }, tags: { amenity: 'bar', name: 'Rivoli' } },
        node(3, { amenity: 'bar', name: 'Cameron House' }, 43.64864, -79.39757),
      ],
    }
    const venues = normalizeOverpass(json)
    expect(venues.map((v) => v.id)).toEqual(['osm-node-1', 'osm-node-3'])
  })

  it('drops a near-identical name at the same spot but keeps different bars next door', () => {
    const json = {
      elements: [
        node(1, { amenity: 'bar', name: "Rock 'N' Horse Saloon", 'addr:street': 'Adelaide Street West' }, 43.6478, -79.3912),
        node(2, { amenity: 'bar', name: "Rock N' Horse" }, 43.64782, -79.39122),
        node(3, { amenity: 'bar', name: 'The Horseshoe Tavern' }, 43.64785, -79.3912),
      ],
    }
    expect(normalizeOverpass(json).map((v) => v.name)).toEqual(["Rock 'N' Horse Saloon", 'The Horseshoe Tavern'])
  })
})

const horseshoeSeed = { id: 'v1', name: 'The Horseshoe Tavern', latitude: 43.6490702, longitude: -79.3958951, source: 'seed', qr_points: 25 }

describe('matchCurated', () => {
  const osm = normalizeElement(node(10, { amenity: 'bar', name: 'Horseshoe Tavern' }, 43.6491, -79.3960))

  it('matches the same name close by', () => {
    expect(matchCurated(osm, [horseshoeSeed])?.id).toBe('v1')
  })

  it('does not match when too far away', () => {
    expect(matchCurated({ ...osm, latitude: 43.66 }, [horseshoeSeed])).toBeNull()
  })

  it('matches a reworded name only when very close', () => {
    const rex = { id: 'v9', name: 'The Rex Hotel Jazz Bar', latitude: 43.6505964, longitude: -79.3885233 }
    const osmRex = { name: 'The Rex Jazz & Blues Bar', latitude: 43.6506, longitude: -79.3886 }
    expect(nameSimilarity(osmRex.name, rex.name)).toBe(0.5)
    expect(matchCurated(osmRex, [rex])?.id).toBe('v9')
    expect(matchCurated({ ...osmRex, latitude: 43.6515 }, [rex])).toBeNull() // ~100 m away
  })

  it('does not match a different name next door', () => {
    expect(matchCurated({ ...osm, name: 'Cameron House' }, [horseshoeSeed])).toBeNull()
  })
})

describe('planSync', () => {
  const horseshoe = normalizeElement(node(10, { amenity: 'bar', name: 'Horseshoe Tavern' }, 43.6491, -79.396))
  const newBar = normalizeElement(node(20, { amenity: 'pub', name: 'New Pub' }, 43.7, -79.4))

  it('merges OSM into the matching curated doc and adds new venues', () => {
    const plan = planSync([horseshoe, newBar], [horseshoeSeed])
    expect(plan.writes.map((w) => w.id)).toEqual(['v1', 'osm-node-20'])
    expect(plan.added).toEqual(['osm-node-20'])
    expect(plan.matchedCurated).toEqual([{ id: 'v1', name: 'The Horseshoe Tavern', osmName: 'Horseshoe Tavern' }])
    expect(plan.unmatchedCurated).toEqual([])
    // Synced fields only: app-owned fields like qr_points are never written.
    expect(plan.writes[0].data).not.toHaveProperty('qr_points')
    expect(plan.writes[0].data).not.toHaveProperty('id')
    expect(plan.writes[0].data).toMatchObject({ source: 'osm', active: true, approved: true, osm: { type: 'node', id: 10 } })
  })

  it('does not blank out a curated venue\'s details that OSM lacks', () => {
    const plan = planSync([horseshoe], [{ ...horseshoeSeed, phone: '(416) 598-4226' }])
    expect(plan.writes[0].data).not.toHaveProperty('phone')
    expect(plan.writes[0].data).not.toHaveProperty('opening_hours')
    expect(plan.writes[0].data).not.toHaveProperty('name') // keeps "The Horseshoe Tavern"
  })

  it('keeps the same doc ids on the next run', () => {
    const first = planSync([horseshoe, newBar], [horseshoeSeed])
    const afterFirst = first.writes.map((w) => ({ id: w.id, ...w.data }))
    const second = planSync([horseshoe, newBar], afterFirst)
    expect(second.writes.map((w) => w.id)).toEqual(['v1', 'osm-node-20'])
    expect(second.added).toEqual([])
  })

  it('deactivates venues that left OSM but not curated or user-registered ones', () => {
    const existing = [
      { id: 'osm-node-99', name: 'Closed Bar', osm: { type: 'node', id: 99 }, active: true },
      { id: 'v2', name: 'Massey Hall', latitude: 43.654, longitude: -79.379, source: 'seed' },
      { id: 'abc123', name: 'My House Show', owner_uid: 'u1', approved: false },
    ]
    const plan = planSync([newBar], existing)
    expect(plan.deactivate).toEqual(['osm-node-99'])
    expect(plan.unmatchedCurated).toEqual([{ id: 'v2', name: 'Massey Hall' }])
  })
})

describe('buildIndex', () => {
  it('keeps only visible venues and prefers owner hours', () => {
    const index = buildIndex([
      { id: 'v10', name: 'A', latitude: 1, longitude: 2, venue_type: 'bar', opening_hours: 'Mo 10:00-12:00', hours_override: 'Tu 10:00-12:00', is_supporter: true, qr_points: 15, address: '1 Main St', website: 'https://a.ca', phone: '416' },
      { id: 'v2', name: 'B', latitude: 1, longitude: 2, venue_type: 'concert_hall' },
      { id: 'osm-node-1', name: 'Gone', latitude: 1, longitude: 2, active: false },
      { id: 'osm-node-2', name: 'Hidden', latitude: 1, longitude: 2, hidden: true },
      { id: 'u1', name: 'Pending', latitude: 1, longitude: 2, approved: false },
      { id: 'u2', name: 'No location' },
    ])
    expect(index).toEqual([
      { id: 'v2', n: 'B', lat: 1, lng: 2, t: 'concert_hall', pts: 50 },
      { id: 'v10', n: 'A', lat: 1, lng: 2, t: 'bar', pts: 15, a: '1 Main St', w: 'https://a.ca', oh: 'Tu 10:00-12:00', sup: true },
    ])
  })

  it('stays well under the 1 MiB Firestore document limit for 2,500 venues', () => {
    const docs = Array.from({ length: 2500 }, (_, i) => ({
      id: `osm-node-${10000000000 + i}`,
      name: `Some Fairly Long Venue Name Number ${i}`,
      latitude: 43.123456,
      longitude: -79.123456,
      venue_type: 'music_venue',
      address: '1234 Queen Street West, Unit 200',
      website: 'https://www.some-fairly-long-venue-website.com/',
      opening_hours: 'Mo-Th 16:00-01:00; Fr,Sa 16:00-02:00; Su 12:00-23:00',
      is_supporter: true,
    }))
    const bytes = Buffer.byteLength(JSON.stringify(buildIndex(docs)))
    expect(bytes).toBeLessThan(900 * 1024)
  })
})

describe('summarize', () => {
  it('counts types and hours', () => {
    const s = summarize([
      { venue_type: 'bar', opening_hours: 'x' },
      { venue_type: 'bar', opening_hours: null },
      { venue_type: 'club', opening_hours: 'y' },
    ])
    expect(s).toEqual({ total: 3, withHours: 2, byType: { bar: 2, club: 1 } })
  })
})
