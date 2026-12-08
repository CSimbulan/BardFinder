import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { getMasterEvent, getEventLineup } from '../lib/events'

export default function EventLandingPage() {
  const { id } = useParams()
  const { user, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const [event, setEvent] = useState(null)
  const [lineup, setLineup] = useState([])
  const [loading, setLoading] = useState(true)
  const [signingIn, setSigningIn] = useState(false)

  useEffect(() => {
    loadEvent()
  }, [id])

  useEffect(() => {
    if (user && event) {
      navigate(`/event/${id}/join`, { replace: true })
    }
  }, [user, event])

  const loadEvent = async () => {
    try {
      const [ev, lu] = await Promise.all([getMasterEvent(id), getEventLineup(id)])
      setEvent(ev)
      setLineup(lu)
    } catch (e) {
      console.error(e)
    }
    setLoading(false)
  }

  const handleSignIn = async () => {
    setSigningIn(true)
    try {
      await loginWithGoogle()
    } catch (e) {
      console.error(e)
      setSigningIn(false)
    }
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#0a0a1e' }}>
      <div style={{ width: 40, height: 40, border: '4px solid rgba(34,211,238,0.3)', borderTop: '4px solid #22d3ee', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )

  if (!event) return (
    <div style={{ minHeight: '100vh', background: '#0a0a1e', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      <div style={{ textAlign: 'center', color: 'white' }}>
        <div style={{ fontSize: '3rem', marginBottom: 12 }}>😕</div>
        <h2 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 800 }}>Event Not Found</h2>
        <p style={{ color: 'rgba(255,255,255,0.5)' }}>This event may have been removed or the link is invalid.</p>
      </div>
    </div>
  )

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(160deg, #0a0a1e 0%, #0f1a3d 50%, #0a0a1e 100%)',
      padding: '2rem 1rem',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center',
    }}>
      {['🎵','🎸','🎤','🎶','🥁'].map((n, i) => (
        <div key={i} style={{
          position: 'fixed',
          left: `${10 + i * 20}%`,
          top: `${5 + (i % 3) * 25}%`,
          fontSize: `${1.5 + (i % 3) * 0.5}rem`,
          opacity: 0.06,
          animation: `float ${3 + i * 0.5}s ease-in-out infinite`,
          animationDelay: `${i * 0.3}s`,
          pointerEvents: 'none',
        }}>{n}</div>
      ))}

      <div style={{ maxWidth: 480, width: '100%' }}>
        {/* BardFinder logo */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 6 }}>🎵</div>
          <h1 style={{
            fontFamily: 'Poppins,sans-serif', fontWeight: 900,
            fontSize: '1.8rem', margin: 0,
            background: 'linear-gradient(135deg,#22d3ee,#a78bfa)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>BardFinder</h1>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.15em', margin: '4px 0 0' }}>TORONTO</p>
        </div>

        {/* You've been invited card */}
        <div style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(34,211,238,0.2)',
          borderRadius: '1.5rem', padding: '1.5rem',
          marginBottom: 16, textAlign: 'center',
        }}>
          <div style={{ fontSize: '2rem', marginBottom: 8 }}>🎤</div>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.15em', margin: '0 0 6px' }}>YOU'VE BEEN INVITED TO PLAY</p>
          <h2 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.6rem', margin: '0 0 4px' }}>{event.event_name}</h2>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', margin: '0 0 16px' }}>
            {event.venue_name} · {event.date} · Doors {event.doors_time}
          </p>

          {event.ticket_price > 0 && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.3)', borderRadius: 999, padding: '4px 14px', marginBottom: 12 }}>
              <span style={{ color: '#22d3ee', fontWeight: 700, fontSize: '13px' }}>🎟️ ${event.ticket_price} tickets</span>
            </div>
          )}
          {event.ticket_price === 0 && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 999, padding: '4px 14px', marginBottom: 12 }}>
              <span style={{ color: '#86efac', fontWeight: 700, fontSize: '13px' }}>🆓 Free Show</span>
            </div>
          )}

          {event.description && (
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', margin: '0 0 8px', lineHeight: 1.5 }}>{event.description}</p>
          )}
        </div>

        {/* Lineup preview */}
        {lineup.length > 0 && (
          <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '1.25rem', padding: '1.25rem',
            marginBottom: 16,
          }}>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', margin: '0 0 10px' }}>TONIGHT'S LINEUP SO FAR</p>
            {lineup.map((slot, i) => (
              <div key={slot.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: i < lineup.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
                <span style={{ color: '#22d3ee', fontWeight: 800, fontSize: '12px', width: 18 }}>{i+1}</span>
                <div style={{ flex: 1 }}>
                  <p style={{ color: 'white', fontWeight: 700, margin: 0, fontSize: '13px' }}>{slot.artist_name}</p>
                  <p style={{ color: 'rgba(255,255,255,0.35)', margin: 0, fontSize: '11px', textTransform: 'capitalize' }}>{slot.set_time} · {slot.genre?.replace('_',' ')}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CTA — sign in to join */}
        <div style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(34,211,238,0.15)',
          borderRadius: '1.25rem', padding: '1.5rem',
          textAlign: 'center', marginBottom: 16,
        }}>
          <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, margin: '0 0 6px', fontSize: '1.1rem' }}>
            Want to play this show?
          </h3>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', margin: '0 0 18px' }}>
            Sign in with Google to request your slot — it's free and takes 10 seconds
          </p>
          <button onClick={handleSignIn} disabled={signingIn} style={{
            width: '100%', padding: '14px',
            background: 'linear-gradient(135deg,#22d3ee,#3b82f6)',
            border: 'none', borderRadius: 999, color: 'white',
            fontWeight: 800, fontSize: '15px', cursor: 'pointer',
            fontFamily: 'Poppins,sans-serif',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            boxShadow: '0 8px 24px rgba(34,211,238,0.3)',
            opacity: signingIn ? 0.7 : 1,
          }}>
            <img src="https://www.google.com/favicon.ico" width={18} height={18} alt="" style={{ borderRadius: 3 }} />
            {signingIn ? 'Signing in...' : 'Sign in with Google to Join'}
          </button>

          <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: '11px', marginTop: 12 }}>
            Already have BardFinder? Signing in will take you straight to the join page.
          </p>
        </div>

        {/* What is BardFinder */}
        <div style={{
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: '1.25rem', padding: '1.25rem',
        }}>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', margin: '0 0 10px' }}>WHAT IS BARDFINDER?</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              ['🗺️', 'Live music map of Toronto'],
              ['🎤', 'Create & manage multi-band events'],
              ['📷', 'QR check-ins for fans to earn points'],
              ['🎸', 'Discover new venues & artists'],
            ].map(([emoji, text]) => (
              <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: '1.1rem' }}>{emoji}</span>
                <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px' }}>{text}</span>
              </div>
            ))}
          </div>
          <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: '10px', marginTop: 12, textAlign: 'center' }}>
            BardFinder by MenguPixel
          </p>
        </div>
      </div>

      <style>{`
        @keyframes float {
          0%,100% { transform: translateY(0) rotate(0deg); }
          50%      { transform: translateY(-20px) rotate(10deg); }
        }
      `}</style>
    </div>
  )
}