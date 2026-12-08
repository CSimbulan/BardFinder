// Turns an OpenStreetMap opening_hours string (e.g. "Mo-Th 16:00-01:00; Fr,Sa 16:00-02:00")
// into "Open now · closes 1 AM" and a weekly table. The parser (opening_hours.js) is large,
// so it is only loaded the first time hours are shown.
import { format, addDays, startOfWeek, isSameDay } from 'date-fns'

// Holidays are looked up for Ontario.
const TORONTO = { lat: 43.6532, lon: -79.3832, address: { country_code: 'ca', state: 'Ontario' } }

let parserPromise = null
function loadParser() {
  parserPromise ??= import('opening_hours').then((m) => m.default)
  return parserPromise
}

// Owner-entered hours win over OpenStreetMap's.
export function venueHours(venue) {
  return venue?.hours_override || venue?.opening_hours || null
}

function time(date) {
  return format(date, date.getMinutes() ? 'h:mm a' : 'h a')
}

function when(date, now) {
  if (isSameDay(date, now)) return time(date)
  if (isSameDay(date, addDays(now, 1)) && date.getHours() < 6) return time(date) // "closes 2 AM" tonight
  if (isSameDay(date, addDays(now, 1))) return `tomorrow ${time(date)}`
  return `${format(date, 'EEE')} ${time(date)}`
}

// One row per day, Monday first: { day: 'Mon', text: '4 PM – 1 AM', isToday }
function weeklyTable(oh, now) {
  const monday = startOfWeek(now, { weekStartsOn: 1 })
  // Start a day early so Sunday-night hours that run past midnight aren't shown as Monday 12 AM.
  const intervals = oh.getOpenIntervals(addDays(monday, -1), addDays(monday, 8))
  return Array.from({ length: 7 }, (_, i) => {
    const dayStart = addDays(monday, i)
    const dayEnd = addDays(dayStart, 1)
    const allDay = intervals.some(([from, to]) => from <= dayStart && to >= dayEnd)
    const parts = intervals
      .filter(([from]) => from >= dayStart && from < dayEnd)
      .map(([from, to]) => (to - from >= 86400000 ? 'Open 24 hours' : `${time(from)} – ${time(to)}`))
    return {
      day: format(dayStart, 'EEE'),
      text: allDay ? 'Open 24 hours' : parts.join(', ') || 'Closed',
      isToday: isSameDay(dayStart, now),
    }
  })
}

// Returns null when there are no hours or they can't be understood.
export async function getOpenStatus(hours, now = new Date()) {
  if (!hours || typeof hours !== 'string') return null
  const OpeningHours = await loadParser()
  let oh
  try {
    oh = new OpeningHours(hours, TORONTO, { locale: 'en' })
  } catch {
    return null
  }

  const isOpen = oh.getState(now)
  const unknown = oh.getUnknown(now)
  const next = oh.getNextChange(now)
  // getNextChange gives up after a while, so "no next change" means always open or always closed.
  let label
  if (unknown) label = 'Hours vary'
  else if (isOpen) label = next ? `Open now · closes ${when(next, now)}` : 'Open 24 hours'
  else label = next ? `Closed · opens ${when(next, now)}` : 'Closed'

  return { isOpen: isOpen && !unknown, unknown, nextChange: next || null, label, weekly: weeklyTable(oh, now) }
}
