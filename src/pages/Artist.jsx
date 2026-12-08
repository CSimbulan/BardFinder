import React, { useState, useEffect } from 'react'
import PageHeader from '../components/PageHeader'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { TORONTO_EVENTS, TORONTO_VENUES } from '../data/mockData'
import { db } from '../lib/firebase'
import { doc, getDoc } from 'firebase/firestore'
import { format } from 'date-fns'
import { useAuth } from '../lib/AuthContext'
import { useRSVP } from '../lib/rsvp'

const SocialBtn = ({ href, label, emoji, color }) => {
  if (!href) return null
  const url = href.startsWith('http') ? href : `https://${href}`
  return (
    <a href={url} target="_blank" rel="noreferrer" style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      background: color || 'rgba(255,255,255,0.08)',
      border: '1px solid rgba(255,255,255,0.12)',
      borderRadius: 999, padding: '6px 14px',
      color: 'white', fontWeight: 700, fontSize: '12px',
      textDecoration: 'none',
    }}>
      <span>{emoji}</span> {label}
    </a>
  )
}

export default function ArtistPage() {
  const { name } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toggleRSVP, isGoing } = useRSVP()
  const [artistProfile, setArtistProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  // Decode artist name from URL
  const artistName = decodeURIComponent(name)

  // Get all events for this artist from mock data
  const artistEvents = TORONTO_EVENTS.filter(e => e.artist_name === artistName)
  const today = new Date().toISOString().split('T')[0]
  const upcoming = artistEvents.filter(e => e.date >= today).sort((a, b) => new Date(a.date) - new Date(b.date))
  const past = artistEvents.filter(e => e.date < today)
  const venueMap = Object.fromEntries(TORONTO_VENUES.map(v => [v.id, v]))

  // Try to load artist profile from Firebase
  useEffect(() => {
    const load = async () => {
      try {
        // Search artists collection by artist_name
        const { getDocs, collection, query, where } = await import('firebase/firestore')
        const q = query(collection(db, 'artists'), where('artist_name', '==', artistName))
        const snap = await getDocs(q)
        if (!snap.empty) setArtistProfile({ id: snap.docs[0].id, ...snap.docs[0].data() })
      } catch (e) { /* no firebase profile */ }
      setLoading(false)
    }
    load()
  }, [artistName])

  const cardStyle = {
    background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)',
    border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem',
    padding: '1.25rem', marginBottom: 14,
  }

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 600, margin: '0 auto' }}>
      <button onClick={() => navigate(-1)} style={{ color: 'rgba(255,255,255,0.5)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '13px', marginBottom: 16 }}>← Back</button>

      {/* Artist header */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
          <div style={{
            width: 64, height: 64, borderRadius: '50%', flexShrink: 0,
            background: 'linear-gradient(135deg,#a855f7,#ec4899)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.8rem', border: '3px solid rgba(168,85,247,0.4)',
            boxShadow: '0 0 20px rgba(168,85,247,0.3)',
          }}>🎤</div>
          <div>
            <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.4rem', margin: '0 0 4px' }}>{artistName}</h1>
            {artistProfile?.genre && (
              <span style={{ background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: 999, padding: '2px 10px', fontSize: '11px', color: '#22d3ee', fontWeight: 700, textTransform: 'capitalize' }}>
                {artistProfile.genre.replace('_', ' ')}
              </span>
            )}
            {!artistProfile?.genre && artistEvents[0]?.genre && (
              <span style={{ background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: 999, padding: '2px 10px', fontSize: '11px', color: '#22d3ee', fontWeight: 700, textTransform: 'capitalize' }}>
                {artistEvents[0].genre.replace('_', ' ')}
              </span>
            )}
          </div>
        </div>

        {/* Bio */}
        {artistProfile?.bio && (
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', lineHeight: 1.6, marginBottom: 14 }}>{artistProfile.bio}</p>
        )}

        {/* Music links */}
        {(artistProfile || artistEvents[0]) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(artistProfile?.spotify || artistEvents[0]?.spotify) && <SocialBtn href={artistProfile?.spotify || artistEvents[0]?.spotify} label="Spotify" emoji="🎧" color="rgba(30,215,96,0.2)" />}
            {(artistProfile?.apple_music || artistEvents[0]?.apple_music) && <SocialBtn href={artistProfile?.apple_music || artistEvents[0]?.apple_music} label="Apple Music" emoji="🍎" color="rgba(252,60,68,0.2)" />}
            {(artistProfile?.bandcamp || artistEvents[0]?.bandcamp) && <SocialBtn href={artistProfile?.bandcamp || artistEvents[0]?.bandcamp} label="Bandcamp" emoji="🎵" color="rgba(29,222,194,0.2)" />}
            {(artistProfile?.soundcloud || artistEvents[0]?.soundcloud) && <SocialBtn href={artistProfile?.soundcloud || artistEvents[0]?.soundcloud} label="SoundCloud" emoji="☁️" color="rgba(255,85,0,0.2)" />}
            {(artistProfile?.instagram || artistEvents[0]?.instagram) && <SocialBtn href={artistProfile?.instagram || artistEvents[0]?.instagram} label="Instagram" emoji="📸" color="rgba(225,48,108,0.2)" />}
            {(artistProfile?.website || artistEvents[0]?.website) && <SocialBtn href={artistProfile?.website || artistEvents[0]?.website} label="Website" emoji="🌐" color="rgba(34,211,238,0.2)" />}
          </div>
        )}
      </div>

      {/* Upcoming shows */}
      {upcoming.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>UPCOMING SHOWS ({upcoming.length})</p>
          {upcoming.map(e => {
            const venue = venueMap[e.venue_id]
            const isToday = e.date === today
            const going = isGoing(e.id)
            return (
              <div key={e.id} style={{
                background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)',
                border: `1px solid ${isToday ? 'rgba(251,191,36,0.35)' : 'rgba(34,211,238,0.15)'}`,
                borderRadius: '1.25rem', padding: '1rem', marginBottom: 10,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                  <div>
                    {isToday && (
                      <span style={{ background: 'linear-gradient(135deg,#fbbf24,#f59e0b)', borderRadius: 999, padding: '2px 8px', fontSize: '10px', fontWeight: 800, color: 'white', display: 'inline-block', marginBottom: 4 }}>TONIGHT</span>
                    )}
                    <p style={{ color: 'white', fontWeight: 700, margin: '0 0 2px', fontFamily: 'Poppins,sans-serif' }}>
                      {(() => { try { return format(new Date(e.date + 'T00:00:00'), 'EEE, MMM d') } catch { return e.date } })()}
                    </p>
                    <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '12px', margin: '0 0 2px' }}>
                      🕐 {e.start_time}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ color: e.ticket_price === 0 ? '#86efac' : '#fbbf24', fontWeight: 800, fontSize: '1rem', margin: 0 }}>
                      {e.ticket_price === 0 ? '🆓 Free' : `$${e.ticket_price}`}
                    </p>
                  </div>
                </div>

                {/* Venue */}
                <Link to={`/venue/${e.venue_id}`} style={{ textDecoration: 'none' }}>
                  <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '0.75rem', padding: '8px 12px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <p style={{ color: 'white', fontWeight: 700, margin: 0, fontSize: '13px' }}>{venue?.name}</p>
                      <p style={{ color: 'rgba(255,255,255,0.35)', margin: 0, fontSize: '11px' }}>{venue?.address}</p>
                    </div>
                    <span style={{ color: '#22d3ee', fontSize: '13px' }}>→</span>
                  </div>
                </Link>

                {/* Ticket + RSVP buttons */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => toggleRSVP(e.id, e)}
                    style={{
                      flex: 1, padding: '9px',
                      background: going ? 'linear-gradient(135deg,#22c55e,#16a34a)' : 'rgba(255,255,255,0.05)',
                      border: `1px solid ${going ? 'rgba(34,197,94,0.5)' : 'rgba(255,255,255,0.12)'}`,
                      borderRadius: 999, color: 'white', fontWeight: 700,
                      fontSize: '12px', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    }}>
                    {going ? '✓ I\'m Going!' : '+ I\'m Going'}
                  </button>

                  {/* Ticket link — venue website, ticketmaster etc */}
                  {(e.ticket_url || venue?.website) && (
                    <a
                      href={e.ticket_url || venue?.website}
                      target="_blank" rel="noreferrer"
                      style={{
                        flex: 1, padding: '9px',
                        background: 'rgba(251,191,36,0.15)',
                        border: '1px solid rgba(251,191,36,0.3)',
                        borderRadius: 999, color: '#fbbf24',
                        fontWeight: 700, fontSize: '12px',
                        textDecoration: 'none',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                      }}>
                      🎟️ Get Tickets
                    </a>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Past shows */}
      {past.length > 0 && (
        <div>
          <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>PAST SHOWS</p>
          {past.map(e => {
            const venue = venueMap[e.venue_id]
            return (
              <Link key={e.id} to={`/venue/${e.venue_id}`} style={{ textDecoration: 'none' }}>
                <div style={{ background: 'rgba(10,10,30,0.5)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '1rem', padding: '10px 14px', marginBottom: 8, opacity: 0.6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <PageHeader title='🎤 Artist' />
                  <div>
                    <p style={{ color: 'white', fontWeight: 700, margin: 0, fontSize: '13px' }}>{venue?.name}</p>
                    <p style={{ color: 'rgba(255,255,255,0.4)', margin: 0, fontSize: '11px' }}>{e.date} · {e.start_time}</p>
                  </div>
                  <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '13px' }}>→</span>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {artistEvents.length === 0 && (
        <div style={{ ...cardStyle, textAlign: 'center', padding: '2rem' }}>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontWeight: 700 }}>No shows listed for this artist yet</p>
        </div>
      )}
    </div>
  )
}
