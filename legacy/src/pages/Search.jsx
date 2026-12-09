import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { TORONTO_EVENTS, GENRES } from '../data/mockData'
import { useVenueLookup } from '../lib/venues'
import { format, parseISO } from 'date-fns'

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all') // all, venues, events, artists
  const [venueLimit, setVenueLimit] = useState(20)
  const { venues, venueMap } = useVenueLookup()

  const q = query.toLowerCase().trim()

  const matchedVenues = venues.filter(v =>
    v.name.toLowerCase().includes(q) ||
    (v.address || '').toLowerCase().includes(q) ||
    (v.venue_type || '').replace('_', ' ').includes(q)
  )

  const matchedEvents = TORONTO_EVENTS.filter(e =>
    e.artist_name.toLowerCase().includes(q) ||
    e.event_title?.toLowerCase().includes(q) ||
    e.genre.includes(q)
  )

  const artists = [...new Set(TORONTO_EVENTS.map(e => e.artist_name))]
  const matchedArtists = artists.filter(a => a.toLowerCase().includes(q))

  const hasResults = matchedVenues.length > 0 || matchedEvents.length > 0 || matchedArtists.length > 0

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 700, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.8rem' }}>🔍 Search</h1>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>Find venues, events and artists</p>
      </div>

      {/* Search input */}
      <div style={{ position: 'relative', marginBottom: 16 }}>
        <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontSize: '1.1rem' }}>🔍</span>
        <input
          autoFocus
          value={query}
          onChange={e => { setQuery(e.target.value); setVenueLimit(20) }}
          placeholder="Search artists, venues, genres..."
          style={{
            width: '100%', padding: '13px 14px 13px 42px',
            borderRadius: '1rem', border: '1px solid rgba(34,211,238,0.3)',
            background: '#1e293b', color: 'white', colorScheme: 'dark',
            fontSize: '15px', outline: 'none', boxSizing: 'border-box',
            boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
          }}
        />
        {query && (
          <button onClick={() => setQuery('')} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', fontSize: '1.1rem' }}>✕</button>
        )}
      </div>

      {/* Filter pills */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, overflowX: 'auto' }} className="no-scrollbar">
        {[['all','All'],['venues','Venues'],['events','Events'],['artists','Artists']].map(([val, label]) => (
          <button key={val} onClick={() => setFilter(val)} style={{
            borderRadius: 999, padding: '6px 14px', fontSize: '12px', fontWeight: 700,
            border: '1px solid', cursor: 'pointer', whiteSpace: 'nowrap',
            background: filter === val ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(10,10,30,0.7)',
            color: filter === val ? 'white' : 'rgba(255,255,255,0.5)',
            borderColor: filter === val ? '#22d3ee' : 'rgba(255,255,255,0.1)',
          }}>{label}</button>
        ))}
      </div>

      {/* Genre quick search */}
      {!query && (
        <div style={{ marginBottom: 24 }}>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>BROWSE BY GENRE</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {GENRES.map(g => (
              <button key={g} onClick={() => setQuery(g)} style={{
                borderRadius: 999, padding: '6px 14px', fontSize: '12px', fontWeight: 700,
                border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer',
                background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.6)',
                textTransform: 'capitalize',
              }}>{g.replace('_',' ')}</button>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      {query && (
        <>
          {!hasResults && (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'rgba(255,255,255,0.3)' }}>
              <div style={{ fontSize: '3rem', marginBottom: 8 }}>🎵</div>
              <p style={{ fontWeight: 700 }}>No results for "{query}"</p>
              <p style={{ fontSize: '13px' }}>Try a different search term</p>
            </div>
          )}

          {/* Venues */}
          {(filter === 'all' || filter === 'venues') && matchedVenues.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>VENUES ({matchedVenues.length})</p>
              {matchedVenues.slice(0, venueLimit).map(v => (
                <Link key={v.id} to={`/venue/${v.id}`} style={{ textDecoration: 'none' }}>
                  <div style={{ background: 'rgba(10,10,30,0.85)', border: '1px solid rgba(34,211,238,0.15)', borderRadius: '1rem', padding: '12px 14px', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg,#8b5cf6,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', flexShrink: 0 }}>
                      {{'bar':'🍺','pub':'🍻','club':'🌃','music_venue':'🎸','concert_hall':'🏛️','restaurant':'🍽️','outdoor_space':'🌳','cafe':'☕','theater':'🎭'}[v.venue_type] || '🎵'}
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ color: 'white', fontWeight: 700, margin: '0 0 2px', fontSize: '14px' }}>{v.name}</p>
                      <p style={{ color: 'rgba(255,255,255,0.4)', margin: 0, fontSize: '12px', textTransform: 'capitalize' }}>{(v.venue_type || 'venue').replace('_',' ')}{v.address ? ` · ${v.address}` : ''}</p>
                    </div>
                    {v.is_supporter && <span style={{ fontSize: '14px' }}>⭐</span>}
                    <span style={{ color: '#22d3ee', fontSize: '14px' }}>→</span>
                  </div>
                </Link>
              ))}
              {matchedVenues.length > venueLimit && (
                <button onClick={() => setVenueLimit(n => n + 20)} style={{ width: '100%', padding: '10px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '0.75rem', color: '#22d3ee', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>
                  Show more ({matchedVenues.length - venueLimit} left)
                </button>
              )}
            </div>
          )}

          {/* Artists */}
          {(filter === 'all' || filter === 'artists') && matchedArtists.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>ARTISTS ({matchedArtists.length})</p>
              {matchedArtists.map(artist => {
                const artistEvents = TORONTO_EVENTS.filter(e => e.artist_name === artist)
                const genres = [...new Set(artistEvents.map(e => e.genre))]
                return (
                  <div key={artist} style={{ background: 'rgba(10,10,30,0.85)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '1rem', padding: '12px 14px', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg,#fbbf24,#f59e0b)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>🎤</div>
                    <div>
                      <p style={{ color: 'white', fontWeight: 700, margin: '0 0 2px', fontSize: '14px' }}>{artist}</p>
                      <p style={{ color: 'rgba(255,255,255,0.4)', margin: 0, fontSize: '12px', textTransform: 'capitalize' }}>{genres.join(', ').replace(/_/g,' ')} · {artistEvents.length} shows</p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Events */}
          {(filter === 'all' || filter === 'events') && matchedEvents.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>EVENTS ({matchedEvents.length})</p>
              {matchedEvents.map(e => {
                const venue = venueMap[e.venue_id]
                const today = new Date().toISOString().split('T')[0]
                const isToday = e.date === today
                return (
                  <Link key={e.id} to={`/venue/${e.venue_id}`} style={{ textDecoration: 'none' }}>
                    <div style={{ background: 'rgba(10,10,30,0.85)', border: `1px solid ${isToday ? 'rgba(251,191,36,0.3)' : 'rgba(255,255,255,0.08)'}`, borderRadius: '1rem', padding: '12px 14px', marginBottom: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <p style={{ color: 'white', fontWeight: 700, margin: '0 0 2px', fontSize: '14px' }}>{e.artist_name}</p>
                          <p style={{ color: 'rgba(255,255,255,0.4)', margin: '0 0 4px', fontSize: '12px' }}>{venue?.name} · {e.start_time}</p>
                          <p style={{ color: 'rgba(255,255,255,0.3)', margin: 0, fontSize: '11px', textTransform: 'capitalize' }}>{e.genre.replace('_',' ')}</p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          {isToday && <span style={{ background: 'rgba(251,191,36,0.2)', border: '1px solid rgba(251,191,36,0.4)', borderRadius: 999, padding: '2px 8px', fontSize: '10px', color: '#fbbf24', fontWeight: 700, display: 'block', marginBottom: 4 }}>TONIGHT</span>}
                          <span style={{ color: e.ticket_price === 0 ? '#86efac' : '#22d3ee', fontSize: '12px', fontWeight: 700 }}>{e.ticket_price === 0 ? 'Free' : `$${e.ticket_price}`}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
