import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TORONTO_EVENTS, GENRES } from '../data/mockData'
import { useVenueLookup } from '../lib/venues'
import { useAuth } from '../lib/AuthContext'
import { useRSVP } from '../lib/rsvp'
import { format } from 'date-fns'
import { EventCardSkeleton } from '../components/Skeleton'
import Tutorial from '../components/Tutorial'

const today = new Date().toISOString().split('T')[0]
const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0]

// Genre colors for pills
const GENRE_COLORS = {
  rock:'#ef4444', pop:'#ec4899', jazz:'#f59e0b', blues:'#3b82f6',
  country:'#84cc16', electronic:'#a855f7', hip_hop:'#f97316',
  reggae:'#22c55e', folk:'#78716c', indie:'#22d3ee', punk:'#e11d48',
  metal:'#6b7280', 'r&b':'#8b5cf6', classical:'#0ea5e9', alternative:'#14b8a6',
}

export default function DiscoverPage() {
  const { profile } = useAuth()
  const { venueMap } = useVenueLookup()
  const { isGoing, toggleRSVP } = useRSVP()
  const [query, setQuery] = useState('')
  const [activeGenre, setActiveGenre] = useState(null)
  const [dateFilter, setDateFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const touchStartY = useRef(null)
  const navigate = useNavigate()
  const [showTutorial, setShowTutorial] = useState(() => {
    // Show tutorial once - stored in localStorage
    return !localStorage.getItem('bardfinder_tutorial_done')
  })

  const completeTutorial = () => {
    localStorage.setItem('bardfinder_tutorial_done', '1')
    setShowTutorial(false)
  }

  // Simulate initial load skeleton
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 700)
    return () => clearTimeout(t)
  }, [])

  // Pull to refresh
  const handleTouchStart = (e) => { touchStartY.current = e.touches[0].clientY }
  const handleTouchEnd = (e) => {
    if (!touchStartY.current) return
    const diff = e.changedTouches[0].clientY - touchStartY.current
    if (diff > 80 && !refreshing) {
      setRefreshing(true)
      if (navigator.vibrate) navigator.vibrate(10)
      setTimeout(() => setRefreshing(false), 1000)
    }
    touchStartY.current = null
  }

  const q = query.toLowerCase().trim()

  const filtered = TORONTO_EVENTS.filter(e => {
    const venue = venueMap[e.venue_id]
    const matchesQuery = !q ||
      e.artist_name.toLowerCase().includes(q) ||
      e.event_title?.toLowerCase().includes(q) ||
      e.genre.includes(q) ||
      venue?.name.toLowerCase().includes(q)
    const matchesGenre = !activeGenre || e.genre === activeGenre
    const matchesDate =
      dateFilter === 'all'      ? true :
      dateFilter === 'today'    ? e.date === today :
      dateFilter === 'tomorrow' ? e.date === tomorrow :
      dateFilter === 'free'     ? e.ticket_price === 0 : true
    return matchesQuery && matchesGenre && matchesDate
  }).sort((a, b) => new Date(a.date) - new Date(b.date))

  const isSearching = q.length > 0 || activeGenre || dateFilter !== 'all'
  const todayEvents    = TORONTO_EVENTS.filter(e => e.date === today)
  const featuredEvents = TORONTO_EVENTS.filter(e => e.is_featured && e.date >= today)
  const freeEvents     = TORONTO_EVENTS.filter(e => e.ticket_price === 0 && e.date >= today)
  const favGenreEvents = profile?.favorite_genres?.length > 0
    ? TORONTO_EVENTS.filter(e => profile.favorite_genres.includes(e.genre) && e.date >= today)
    : []

  return (
    <>
    {showTutorial && <Tutorial onComplete={completeTutorial} />}
    <div
      className="page-enter"
      style={{ padding: '1rem 1rem 6rem', maxWidth: 700, margin: '0 auto' }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull to refresh */}
      {refreshing && (
        <div className="ptr-indicator">
          <div style={{ width:16, height:16, border:'2px solid rgba(34,211,238,0.3)', borderTop:'2px solid #22d3ee', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
          REFRESHING...
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      )}

      {/* Header */}
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.9rem', margin:'0 0 2px' }}>
          {isSearching ? '🔍 Results' : '🎵 Discover'}
        </h1>
        <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'13px', margin:0 }}>
          {isSearching
            ? `${filtered.length} show${filtered.length !== 1 ? 's' : ''} found`
            : `${todayEvents.length} live tonight in Toronto`}
        </p>
      </div>

      {/* Search bar */}
      <div style={{ position:'relative', marginBottom:12 }}>
        <span style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)', fontSize:'1rem', pointerEvents:'none', opacity:0.5 }}>🔍</span>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Artists, venues, genres..."
          style={{
            width:'100%', padding:'13px 40px 13px 42px',
            borderRadius:'1rem',
            border: query ? '1px solid rgba(34,211,238,0.5)' : '1px solid rgba(255,255,255,0.1)',
            background:'rgba(255,255,255,0.06)', color:'white', colorScheme:'dark',
            fontSize:'15px', outline:'none', boxSizing:'border-box',
            transition:'border-color 0.2s',
          }}
        />
        {query && (
          <button onClick={() => setQuery('')} style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', background:'rgba(255,255,255,0.1)', border:'none', borderRadius:'50%', width:24, height:24, color:'white', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.75rem' }}>✕</button>
        )}
      </div>

      {/* Filter pills row */}
      <div style={{ display:'flex', gap:8, marginBottom:16, overflowX:'auto', paddingBottom:4 }} className="no-scrollbar">
        {[['all','All'],['today','Tonight 🔥'],['tomorrow','Tomorrow'],['free','Free 🆓']].map(([val, label]) => (
          <button key={val} onClick={() => setDateFilter(val)} style={{
            borderRadius:999, padding:'6px 14px', fontSize:'12px', fontWeight:700,
            border:'1px solid', cursor:'pointer', whiteSpace:'nowrap', flexShrink:0,
            background: dateFilter === val ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(10,10,30,0.8)',
            color: dateFilter === val ? 'white' : 'rgba(255,255,255,0.5)',
            borderColor: dateFilter === val ? '#22d3ee' : 'rgba(255,255,255,0.1)',
            boxShadow: dateFilter === val ? '0 4px 12px rgba(34,211,238,0.25)' : 'none',
            transition:'all 0.2s',
          }}>{label}</button>
        ))}
        <div style={{ width:1, background:'rgba(255,255,255,0.08)', flexShrink:0, margin:'4px 0' }} />
        {GENRES.slice(0, 8).map(g => {
          const color = GENRE_COLORS[g] || '#22d3ee'
          return (
            <button key={g} onClick={() => setActiveGenre(activeGenre === g ? null : g)} style={{
              borderRadius:999, padding:'6px 14px', fontSize:'12px', fontWeight:700,
              border:'1px solid', cursor:'pointer', whiteSpace:'nowrap', flexShrink:0,
              background: activeGenre === g ? `${color}25` : 'rgba(10,10,30,0.8)',
              color: activeGenre === g ? color : 'rgba(255,255,255,0.5)',
              borderColor: activeGenre === g ? color : 'rgba(255,255,255,0.1)',
              boxShadow: activeGenre === g ? `0 4px 12px ${color}30` : 'none',
              textTransform:'capitalize', transition:'all 0.2s',
            }}>{g.replace('_', ' ')}</button>
          )
        })}
      </div>

      {/* Loading skeletons */}
      {loading ? (
        Array.from({ length: 5 }).map((_, i) => <EventCardSkeleton key={i} />)
      ) : isSearching ? (
        filtered.length === 0 ? (
          /* Empty search state */
          <div style={{ textAlign:'center', padding:'4rem 2rem' }}>
            <div style={{ fontSize:'3.5rem', marginBottom:12 }}>🎵</div>
            <h3 style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', margin:'0 0 6px' }}>No shows found</h3>
            <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'13px', marginBottom:20 }}>Try a different search or filter</p>
            <button onClick={() => { setQuery(''); setActiveGenre(null); setDateFilter('all') }} style={{ background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:999, padding:'9px 20px', color:'rgba(255,255,255,0.7)', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>
              Clear filters
            </button>
          </div>
        ) : (
          filtered.map(e => <EventCard key={e.id} event={e} isGoing={isGoing} toggleRSVP={toggleRSVP} />)
        )
      ) : (
        <>
          {/* Live tonight — hero section */}
          {todayEvents.length > 0 && (
            <Section title={`🔥 Live Tonight`} count={todayEvents.length} onSeeAll={() => setDateFilter('today')}>
              {todayEvents.slice(0, 5).map(e => <EventCard key={e.id} event={e} isGoing={isGoing} toggleRSVP={toggleRSVP} highlight />)}
            </Section>
          )}

          {/* Based on your taste */}
          {favGenreEvents.length > 0 && (
            <Section title="🎸 Based on Your Taste" count={favGenreEvents.length}>
              {favGenreEvents.slice(0, 4).map(e => <EventCard key={e.id} event={e} isGoing={isGoing} toggleRSVP={toggleRSVP} />)}
            </Section>
          )}

          {/* Featured */}
          {featuredEvents.length > 0 && (
            <Section title="⭐ Featured Shows" count={featuredEvents.length}>
              {featuredEvents.map(e => <EventCard key={e.id} event={e} isGoing={isGoing} toggleRSVP={toggleRSVP} featured />)}
            </Section>
          )}

          {/* Free shows */}
          {freeEvents.length > 0 && (
            <Section title="🆓 Free Shows" count={freeEvents.length} onSeeAll={() => setDateFilter('free')}>
              {freeEvents.slice(0, 4).map(e => <EventCard key={e.id} event={e} isGoing={isGoing} toggleRSVP={toggleRSVP} />)}
            </Section>
          )}

          {/* Empty state if nothing at all */}
          {todayEvents.length === 0 && featuredEvents.length === 0 && freeEvents.length === 0 && (
            <div style={{ textAlign:'center', padding:'4rem 2rem' }}>
              <div style={{ fontSize:'3.5rem', marginBottom:12 }}>🎸</div>
              <h3 style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', margin:'0 0 6px' }}>Quiet night in Toronto</h3>
              <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'13px' }}>Check back soon for upcoming shows!</p>
            </div>
          )}
        </>
      )}
    </div>
    </>
  )
}

function Section({ title, count, children, onSeeAll }) {
  return (
    <div style={{ marginBottom:28 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
        <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'rgba(255,255,255,0.7)', fontSize:'14px', margin:0, letterSpacing:'0.02em' }}>
          {title} <span style={{ color:'rgba(255,255,255,0.3)', fontWeight:600 }}>({count})</span>
        </p>
        {onSeeAll && count > 4 && (
          <button onClick={onSeeAll} style={{ background:'none', border:'none', color:'#22d3ee', fontWeight:700, fontSize:'12px', cursor:'pointer', padding:0 }}>
            See all →
          </button>
        )}
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>{children}</div>
    </div>
  )
}

function EventCard({ event: e, isGoing, toggleRSVP, featured, highlight }) {
  const { venueMap } = useVenueLookup()
  const venue = venueMap[e.venue_id]
  const isToday = e.date === today
  const going = isGoing(e.id)
  const navigate = useNavigate()
  const genreColor = GENRE_COLORS[e.genre] || '#22d3ee'

  const handleGoingClick = (evt) => {
    evt.stopPropagation()
    if (navigator.vibrate) navigator.vibrate(10)
    toggleRSVP(e.id, e)
  }

  return (
    <div style={{
      background: 'rgba(10,10,30,0.85)',
      backdropFilter: 'blur(12px)',
      border: `1px solid ${going ? 'rgba(34,197,94,0.3)' : featured ? 'rgba(251,191,36,0.3)' : highlight ? 'rgba(34,211,238,0.2)' : 'rgba(255,255,255,0.07)'}`,
      borderRadius: '1.25rem',
      padding: '1rem',
      boxShadow: going
        ? '0 4px 20px rgba(34,197,94,0.1)'
        : featured ? '0 4px 20px rgba(251,191,36,0.08)' : 'none',
      transition: 'all 0.2s',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Genre color accent bar */}
      <div style={{ position:'absolute', top:0, left:0, right:0, height:2, background:`linear-gradient(90deg,${genreColor},transparent)`, opacity:0.6 }} />

      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:10 }}>
        {/* Left: info */}
        <div style={{ flex:1, minWidth:0 }}>
          {/* Badges */}
          <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginBottom:5 }}>
            {isToday && (
              <span style={{ background:'linear-gradient(135deg,#fbbf24,#f59e0b)', borderRadius:999, padding:'2px 8px', fontSize:'9px', fontWeight:800, color:'white', letterSpacing:'0.05em' }}>TONIGHT</span>
            )}
            {featured && (
              <span style={{ background:'rgba(251,191,36,0.15)', border:'1px solid rgba(251,191,36,0.35)', borderRadius:999, padding:'2px 8px', fontSize:'9px', fontWeight:800, color:'#fbbf24' }}>FEATURED</span>
            )}
            {going && (
              <span style={{ background:'rgba(34,197,94,0.15)', border:'1px solid rgba(34,197,94,0.35)', borderRadius:999, padding:'2px 8px', fontSize:'9px', fontWeight:800, color:'#86efac' }}>✓ GOING</span>
            )}
          </div>

          {/* Artist name */}
          <button
            onClick={() => navigate(`/artist/${encodeURIComponent(e.artist_name)}`)}
            style={{ background:'none', border:'none', padding:0, cursor:'pointer', textAlign:'left', width:'100%' }}
          >
            <h3 style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'1rem', margin:'0 0 3px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              {e.artist_name}
            </h3>
          </button>

          {/* Venue */}
          <Link to={`/venue/${e.venue_id}`} style={{ textDecoration:'none' }}>
            <p style={{ color:'#22d3ee', fontSize:'12px', margin:'0 0 3px', fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              📍 {venue?.name}
            </p>
          </Link>

          {/* Date + genre */}
          <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'11px', margin:0, display:'flex', alignItems:'center', gap:6, flexWrap:'wrap' }}>
            <span>{(() => { try { return format(new Date(e.date + 'T00:00:00'), 'EEE MMM d') } catch { return e.date } })()}</span>
            <span>·</span>
            <span>{e.start_time}</span>
            {e.genre && <>
              <span>·</span>
              <span style={{ color:genreColor, fontWeight:600, textTransform:'capitalize' }}>{e.genre.replace('_', ' ')}</span>
            </>}
          </p>
        </div>

        {/* Right: price + going button */}
        <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:6, flexShrink:0 }}>
          <p style={{ color: e.ticket_price === 0 ? '#86efac' : '#fbbf24', fontWeight:800, fontSize:'0.95rem', margin:0 }}>
            {e.ticket_price === 0 ? '🆓' : `$${e.ticket_price}`}
          </p>
          <button
            onClick={handleGoingClick}
            style={{
              padding:'6px 12px', borderRadius:999, fontWeight:700, fontSize:'11px',
              border:'1px solid', cursor:'pointer', transition:'all 0.2s',
              background: going ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.06)',
              color: going ? '#86efac' : 'rgba(255,255,255,0.5)',
              borderColor: going ? 'rgba(34,197,94,0.4)' : 'rgba(255,255,255,0.1)',
              transform: going ? 'scale(1.05)' : 'scale(1)',
            }}>
            {going ? '✓ Going' : '+ Going'}
          </button>
        </div>
      </div>

      {/* Tickets button */}
      {(e.ticket_url || venue?.website) && (
        <a
          href={e.ticket_url || venue?.website}
          target="_blank" rel="noreferrer"
          style={{
            display:'flex', alignItems:'center', justifyContent:'center', gap:6,
            marginTop:10, padding:'8px',
            background:'rgba(251,191,36,0.08)', border:'1px solid rgba(251,191,36,0.2)',
            borderRadius:'0.75rem', color:'#fbbf24', fontWeight:700, fontSize:'12px',
            textDecoration:'none', transition:'all 0.2s',
          }}>
          🎟️ Get Tickets
        </a>
      )}
    </div>
  )
}
