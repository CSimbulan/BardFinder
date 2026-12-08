import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { getMasterEvent, getEventLineup } from '../lib/events'
import { db } from '../lib/firebase'
import { collection, query, where, getDocs } from 'firebase/firestore'

export default function AnalyticsPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [event, setEvent] = useState(null)
  const [lineup, setLineup] = useState([])
  const [checkIns, setCheckIns] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadData() }, [id])

  const loadData = async () => {
    const [ev, lu] = await Promise.all([getMasterEvent(id), getEventLineup(id)])
    setEvent(ev)
    setLineup(lu)
    // Load check-ins for this event
    try {
      const q = query(collection(db, 'checkins'), where('event_id', '==', id))
      const snap = await getDocs(q)
      setCheckIns(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    } catch (e) { console.error(e) }
    setLoading(false)
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div style={{ width: 36, height: 36, border: '4px solid rgba(34,211,238,0.3)', borderTop: '4px solid #22d3ee', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )

  if (!event) return <div style={{ padding: '2rem', color: 'white', textAlign: 'center' }}>Event not found.</div>

  const cardStyle = { background: 'rgba(10,10,30,0.85)', border: '1px solid rgba(34,211,238,0.15)', borderRadius: '1.25rem', padding: '1.25rem', marginBottom: 14 }

  const stats = [
    { label: 'Total Check-ins', value: checkIns.length, icon: '📷', color: '#22d3ee' },
    { label: 'Bands on Lineup', value: lineup.length, icon: '🎸', color: '#a855f7' },
    { label: 'Points Given Out', value: checkIns.length * 25, icon: '⭐', color: '#fbbf24' },
    { label: 'Ticket Price', value: event.ticket_price === 0 ? 'Free' : `$${event.ticket_price}`, icon: '🎟️', color: '#22c55e' },
  ]

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 600, margin: '0 auto' }}>
      <button onClick={() => navigate(`/event/${id}`)} style={{ color: 'rgba(255,255,255,0.5)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '13px', marginBottom: 16 }}>← Back to Event</button>

      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.8rem' }}>📊 Analytics</h1>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>{event.event_name}</p>
      </div>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
        {stats.map(stat => (
          <div key={stat.label} style={{ ...cardStyle, marginBottom: 0, textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', marginBottom: 6 }}>{stat.icon}</div>
            <div style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, fontSize: '1.8rem', color: stat.color, marginBottom: 4 }}>{stat.value}</div>
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700 }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Lineup breakdown */}
      <div style={cardStyle}>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 12 }}>LINEUP BREAKDOWN</p>
        {lineup.length === 0 ? (
          <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '13px' }}>No confirmed bands yet.</p>
        ) : lineup.map((slot, i) => (
          <div key={slot.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: i < lineup.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
            <span style={{ color: '#22d3ee', fontWeight: 800, width: 20, fontSize: '12px' }}>{i+1}</span>
            <div style={{ flex: 1 }}>
              <p style={{ color: 'white', fontWeight: 700, margin: 0, fontSize: '13px' }}>{slot.artist_name}</p>
              <p style={{ color: 'rgba(255,255,255,0.35)', margin: 0, fontSize: '11px', textTransform: 'capitalize' }}>{slot.set_time} · {slot.genre?.replace('_',' ')} · {slot.set_length}min</p>
            </div>
          </div>
        ))}
      </div>

      {/* Check-in timeline */}
      <div style={cardStyle}>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 12 }}>CHECK-IN ACTIVITY</p>
        {checkIns.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '1rem' }}>
            <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '13px' }}>No check-ins yet. Print your QR code and display it at the venue!</p>
          </div>
        ) : (
          <div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 80, marginBottom: 8 }}>
              {checkIns.slice(-12).map((c, i) => (
                <div key={c.id} style={{ flex: 1, background: 'linear-gradient(180deg,#22d3ee,#3b82f6)', borderRadius: '3px 3px 0 0', height: `${20 + Math.random() * 60}%`, minHeight: 8 }} />
              ))}
            </div>
            <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', textAlign: 'center' }}>Last {Math.min(checkIns.length, 12)} check-ins</p>
          </div>
        )}
      </div>

      {/* Share link */}
      <div style={cardStyle}>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>SHARE YOUR EVENT</p>
        <button onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/event/${id}/landing`); alert('Link copied!') }} style={{ width: '100%', padding: '12px', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)', border: 'none', borderRadius: 999, color: 'white', fontWeight: 800, fontSize: '14px', cursor: 'pointer' }}>
          🔗 Copy Share Link
        </button>
      </div>
    </div>
  )
}
