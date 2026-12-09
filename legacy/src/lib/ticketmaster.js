// Ticketmaster API integration
// Sign up free at developer.ticketmaster.com to get your API key
// Replace YOUR_API_KEY below with your actual key

const TM_API_KEY = import.meta.env.VITE_TICKETMASTER_API_KEY || 'YOUR_API_KEY'
const TM_BASE = 'https://app.ticketmaster.com/discovery/v2'

// Toronto's Ticketmaster DMA ID
const TORONTO_LATLONG = '43.6532,-79.3832'
const RADIUS = '30' // km

export async function fetchTorontoMusicEvents(date = null) {
  try {
    const today = date || new Date().toISOString().split('T')[0]
    const tomorrow = new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0]

    const params = new URLSearchParams({
      apikey: TM_API_KEY,
      classificationName: 'music',
      latlong: TORONTO_LATLONG,
      radius: RADIUS,
      unit: 'km',
      startDateTime: `${today}T00:00:00Z`,
      endDateTime: `${tomorrow}T23:59:59Z`,
      size: 50,
      sort: 'date,asc',
      countryCode: 'CA',
    })

    const res = await fetch(`${TM_BASE}/events.json?${params}`)
    if (!res.ok) throw new Error(`Ticketmaster API error: ${res.status}`)
    const data = await res.json()

    if (!data._embedded?.events) return []

    return data._embedded.events.map(event => ({
      id: `tm_${event.id}`,
      artist_name: event.name,
      event_title: event.name,
      venue_id: null, // matched separately
      venue_name: event._embedded?.venues?.[0]?.name || 'Toronto',
      venue_address: event._embedded?.venues?.[0]?.address?.line1 || '',
      venue_lat: parseFloat(event._embedded?.venues?.[0]?.location?.latitude) || null,
      venue_lng: parseFloat(event._embedded?.venues?.[0]?.location?.longitude) || null,
      date: event.dates?.start?.localDate || today,
      start_time: formatTime(event.dates?.start?.localTime),
      genre: mapGenre(event.classifications?.[0]?.genre?.name),
      ticket_price: event.priceRanges?.[0]?.min || 0,
      ticket_url: event.url || '',
      image: event.images?.find(i => i.ratio === '16_9' && i.width > 500)?.url || event.images?.[0]?.url || '',
      is_featured: event.classifications?.[0]?.segment?.name === 'Music',
      source: 'ticketmaster',
    }))
  } catch (e) {
    console.error('Ticketmaster fetch error:', e)
    return []
  }
}

export async function fetchEventsByVenue(venueName) {
  try {
    const params = new URLSearchParams({
      apikey: TM_API_KEY,
      keyword: venueName,
      classificationName: 'music',
      countryCode: 'CA',
      size: 20,
      sort: 'date,asc',
    })
    const res = await fetch(`${TM_BASE}/events.json?${params}`)
    if (!res.ok) return []
    const data = await res.json()
    if (!data._embedded?.events) return []
    return data._embedded.events.map(event => ({
      id: `tm_${event.id}`,
      artist_name: event.name,
      date: event.dates?.start?.localDate,
      start_time: formatTime(event.dates?.start?.localTime),
      ticket_url: event.url || '',
      ticket_price: event.priceRanges?.[0]?.min || 0,
      genre: mapGenre(event.classifications?.[0]?.genre?.name),
      source: 'ticketmaster',
    }))
  } catch (e) { return [] }
}

function formatTime(localTime) {
  if (!localTime) return 'TBA'
  const [h, m] = localTime.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 || 12
  return `${hour}:${m.toString().padStart(2, '0')} ${ampm}`
}

function mapGenre(tmGenre) {
  if (!tmGenre) return 'indie'
  const g = tmGenre.toLowerCase()
  if (g.includes('rock')) return 'rock'
  if (g.includes('pop')) return 'pop'
  if (g.includes('jazz')) return 'jazz'
  if (g.includes('hip') || g.includes('rap')) return 'hip_hop'
  if (g.includes('country')) return 'country'
  if (g.includes('electronic') || g.includes('dance')) return 'electronic'
  if (g.includes('folk')) return 'folk'
  if (g.includes('metal')) return 'metal'
  if (g.includes('punk')) return 'punk'
  if (g.includes('r&b') || g.includes('soul')) return 'r&b'
  if (g.includes('blues')) return 'blues'
  if (g.includes('classical')) return 'classical'
  if (g.includes('reggae')) return 'reggae'
  return 'indie'
}
