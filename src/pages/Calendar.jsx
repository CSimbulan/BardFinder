import React, { useState } from 'react'
import PageHeader from '../components/PageHeader'
import { Link } from 'react-router-dom'
import { TORONTO_EVENTS, TORONTO_VENUES } from '../data/mockData'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isToday, parseISO, addMonths, subMonths } from 'date-fns'

const venueMap = Object.fromEntries(TORONTO_VENUES.map(v => [v.id, v]))

export default function CalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState(new Date())

  const days = eachDayOfInterval({ start: startOfMonth(currentMonth), end: endOfMonth(currentMonth) })
  const startDay = startOfMonth(currentMonth).getDay()

  const getEventsForDay = (day) =>
    TORONTO_EVENTS.filter(e => isSameDay(parseISO(e.date), day))

  const selectedEvents = getEventsForDay(selectedDay)

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 700, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.8rem' }}>📅 Calendar</h1>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>Toronto live music schedule</p>
      </div>

      {/* Month navigation */}
      <div style={{ background: 'rgba(10,10,30,0.85)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem', padding: '1.25rem', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '50%', width: 36, height: 36, color: 'white', cursor: 'pointer', fontSize: '1rem' }}>←</button>
          <h2 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, margin: 0 }}>{format(currentMonth, 'MMMM yyyy')}</h2>
          <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '50%', width: 36, height: 36, color: 'white', cursor: 'pointer', fontSize: '1rem' }}>→</button>
        </div>

        {/* Day headers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 8 }}>
          {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
            <div key={d} style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: '11px', fontWeight: 700, padding: '4px' }}>{d}</div>
          ))}
        </div>

        {/* Calendar grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
          {Array.from({ length: startDay }).map((_, i) => <div key={`empty-${i}`} />)}
          {days.map(day => {
            const events = getEventsForDay(day)
            const hasEvents = events.length > 0
            const selected = isSameDay(day, selectedDay)
            const today = isToday(day)

            return (
              <button
                key={day.toISOString()}
                onClick={() => setSelectedDay(day)}
                style={{
                  position: 'relative',
                  padding: '6px 2px',
                  borderRadius: '0.5rem',
                  border: selected ? '2px solid #22d3ee' : today ? '2px solid rgba(251,191,36,0.5)' : '2px solid transparent',
                  background: selected ? 'rgba(34,211,238,0.2)' : 'transparent',
                  color: today ? '#fbbf24' : 'white',
                  fontWeight: today || selected ? 800 : 400,
                  fontSize: '13px',
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                {format(day, 'd')}
                {hasEvents && (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 2, marginTop: 2 }}>
                    {events.slice(0, 3).map((_, i) => (
                      <div key={i} style={{ width: 4, height: 4, borderRadius: '50%', background: '#22d3ee' }} />
                    ))}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Selected day events */}
      <div>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>
          {isToday(selectedDay) ? '🎵 TODAY — ' : ''}{format(selectedDay, 'EEEE, MMMM d').toUpperCase()} ({selectedEvents.length} SHOWS)
        </p>

        {selectedEvents.length === 0 ? (
          <div style={{ background: 'rgba(10,10,30,0.85)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '1.25rem', padding: '2rem', textAlign: 'center' }}>
            <p style={{ color: 'rgba(255,255,255,0.3)', fontWeight: 700 }}>No shows this day</p>
            <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: '13px' }}>Check another date or browse Discover</p>
          </div>
        ) : (
          selectedEvents.map(e => {
            const venue = venueMap[e.venue_id]
            return (
              <Link key={e.id} to={`/venue/${e.venue_id}`} style={{ textDecoration: 'none' }}>
                <div style={{ background: 'rgba(10,10,30,0.85)', border: '1px solid rgba(34,211,238,0.15)', borderRadius: '1rem', padding: '12px 14px', marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <p style={{ color: 'white', fontWeight: 700, margin: '0 0 2px', fontFamily: 'Poppins,sans-serif' }}>{e.artist_name}</p>
                    <p style={{ color: 'rgba(255,255,255,0.4)', margin: '0 0 3px', fontSize: '12px' }}>{venue?.name} · {e.start_time}</p>
                    <span style={{ background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: 999, padding: '1px 8px', fontSize: '10px', color: '#22d3ee', fontWeight: 700, textTransform: 'capitalize' }}>{e.genre.replace('_',' ')}</span>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ color: e.ticket_price === 0 ? '#86efac' : '#fbbf24', fontWeight: 800, margin: '0 0 4px', fontSize: '14px' }}>{e.ticket_price === 0 ? '🆓 Free' : `$${e.ticket_price}`}</p>
                    <span style={{ color: '#22d3ee', fontSize: '12px' }}>→</span>
                  </div>
                </div>
              </Link>
            )
          })
        )}
      </div>
    </div>
  )
}
