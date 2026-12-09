import React from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useVenue, venuePoints } from '../lib/venues'

export default function VenueQRPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { venue, loading } = useVenue(id)

  if (!venue) return (
    <div style={{ padding: '2rem', textAlign: 'center', color: 'white' }}>
      <p>{loading ? 'Loading venue' : 'Venue not found.'}</p>
      <button onClick={() => navigate(-1)} style={{ color: '#22d3ee', background: 'none', border: 'none', cursor: 'pointer' }}>← Back</button>
    </div>
  )

  const qrValue = `gigfinder:venue:${venue.id}`
  const qrUrl = `https://chart.googleapis.com/chart?chs=280x280&cht=qr&chl=${encodeURIComponent(qrValue)}&choe=UTF-8`

  const VENUE_ICONS = { bar:'🍺', pub:'🍻', club:'🌃', music_venue:'🎸', concert_hall:'🏛️', restaurant:'🍽️', outdoor_space:'🌳', cafe:'☕', theater:'🎭', other:'🎶' }

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 500, margin: '0 auto' }}>
      <button onClick={() => navigate(-1)} style={{ color: 'rgba(255,255,255,0.5)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '13px', marginBottom: 16 }}>← Back</button>

      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.8rem' }}>📷 Venue QR Code</h1>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>Print this and display it at your venue</p>
      </div>

      {/* Printable QR card */}
      <div style={{ background: 'white', borderRadius: '1.5rem', padding: '2rem', textAlign: 'center', marginBottom: 20, boxShadow: '0 8px 40px rgba(0,0,0,0.4)' }}>
        <div style={{ fontSize: '2rem', marginBottom: 8 }}>{VENUE_ICONS[venue.venue_type] || '🎵'}</div>
        <h2 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: '#0f172a', fontSize: '1.4rem', margin: '0 0 4px' }}>{venue.name}</h2>
        <p style={{ color: '#64748b', fontSize: '13px', margin: '0 0 20px' }}>{venue.address || ' '}</p>

        <img src={qrUrl} width={240} height={240} alt="Venue QR Code" style={{ display: 'block', margin: '0 auto 20px', borderRadius: 12 }} />

        <div style={{ background: '#f8fafc', borderRadius: '0.75rem', padding: '12px', marginBottom: 16 }}>
          <p style={{ color: '#0f172a', fontWeight: 800, fontSize: '1rem', margin: '0 0 4px', fontFamily: 'Poppins,sans-serif' }}>Scan to Check In</p>
          <p style={{ color: '#64748b', fontSize: '12px', margin: 0 }}>Earn <strong style={{ color: '#f59e0b' }}>+{venuePoints(venue)} points</strong> on GigFinder</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.9rem' }}>🎵</div>
          <span style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: '#0f172a', fontSize: '1rem' }}>GigFinder</span>
          <span style={{ color: '#94a3b8', fontSize: '12px' }}>· Toronto</span>
        </div>
      </div>

      {/* Instructions */}
      <div style={{ background: 'rgba(10,10,30,0.85)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem', padding: '1.25rem', marginBottom: 14 }}>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 12 }}>HOW TO USE</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            ['1️⃣', 'Print this page and cut out the QR card'],
            ['2️⃣', 'Display it at your entrance, bar, or stage'],
            ['3️⃣', 'Fans scan it when they arrive with GigFinder'],
            ['4️⃣', 'They earn points, you get more visibility on the map'],
          ].map(([num, text]) => (
            <div key={num} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '1rem', flexShrink: 0 }}>{num}</span>
              <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px' }}>{text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Points breakdown */}
      <div style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: '1.25rem', padding: '1.25rem' }}>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>POINTS BREAKDOWN</p>
        <div style={{ display: 'flex', justifyContent: 'space-around' }}>
          {[
            ['Bar / Cafe', '10 pts'],
            ['Club / Theater', '25 pts'],
            ['Concert Hall', '50 pts'],
          ].map(([type, pts]) => (
            <div key={type} style={{ textAlign: 'center' }}>
              <p style={{ color: '#fbbf24', fontWeight: 800, fontSize: '1.1rem', margin: '0 0 2px', fontFamily: 'Poppins,sans-serif' }}>{pts}</p>
              <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: '11px', margin: 0 }}>{type}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
