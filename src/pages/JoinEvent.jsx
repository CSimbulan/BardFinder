import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { getMasterEvent, getEventLineup, requestToJoinEvent, getMyInvites, respondToInvite } from '../lib/events'

const GENRES = ['rock','pop','jazz','blues','country','electronic','hip_hop','reggae','folk','classical','indie','punk','metal','r&b','alternative']

export default function JoinEventPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [event, setEvent] = useState(null)
  const [lineup, setLineup] = useState([])
  const [myInvite, setMyInvite] = useState(null)
  const [inviteCode, setInviteCode] = useState(searchParams.get('code') || '')
  const [form, setForm] = useState({ artist_name: profile?.username || '', genre: 'rock', set_time: '9:00 PM', set_length: 45 })
  const [status, setStatus] = useState(null) // null | 'success' | 'error'
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadData() }, [id, user])

  const loadData = async () => {
    const [ev, lu] = await Promise.all([getMasterEvent(id), getEventLineup(id)])
    setEvent(ev)
    setLineup(lu)
    if (user) {
      const invites = await getMyInvites(user.uid)
      const mine = invites.find(i => i.event_id === id)
      setMyInvite(mine || null)
    }
    setLoading(false)
  }

  const handleRequest = async () => {
    if (!user) { navigate('/'); return }
    setLoading(true)
    try {
      await requestToJoinEvent(user.uid, id, form, inviteCode || null)
      setStatus('success')
      setMessage("Request sent! The promoter will review and approve your slot.")
    } catch (e) {
      setStatus('error')
      setMessage(e.message)
    }
    setLoading(false)
  }

  const handleRespondToInvite = async (accept) => {
    setLoading(true)
    await respondToInvite(myInvite.id, accept, form)
    setStatus('success')
    setMessage(accept ? "You're in! See you at the show 🎸" : "Invite declined.")
    setLoading(false)
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div style={{ width: 40, height: 40, border: '4px solid rgba(34,211,238,0.3)', borderTop: '4px solid #22d3ee', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )

  if (!event) return <div style={{ padding: '2rem', textAlign: 'center', color: 'white' }}>Event not found.</div>

  const inputStyle = { width: '100%', padding: '10px 14px', borderRadius: '0.75rem', border: '1px solid rgba(34,211,238,0.3)', background: 'rgba(255,255,255,0.05)', color: 'white', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }
  const labelStyle = { color: 'rgba(255,255,255,0.6)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 4, display: 'block' }
  const cardStyle = { background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem', padding: '1.25rem', marginBottom: 14 }

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 560, margin: '0 auto' }}>
      <button onClick={() => navigate(-1)} style={{ color: 'rgba(255,255,255,0.5)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '13px', marginBottom: 16 }}>← Back</button>

      {/* Event header */}
      <div style={cardStyle}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.5rem', margin: '0 0 4px' }}>{event.event_name}</h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', margin: '0 0 12px' }}>{event.venue_name} · {event.date} · Doors {event.doors_time}</p>
        {event.description && <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '13px', margin: 0 }}>{event.description}</p>}
      </div>

      {/* Current lineup */}
      {lineup.length > 0 && (
        <div style={cardStyle}>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 10 }}>TONIGHT'S LINEUP</p>
          {lineup.map((slot, i) => (
            <div key={slot.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <span style={{ color: '#22d3ee', fontWeight: 800, width: 20, fontSize: '12px' }}>{i+1}</span>
              <div>
                <p style={{ color: 'white', fontWeight: 700, margin: 0, fontSize: '13px' }}>{slot.artist_name}</p>
                <p style={{ color: 'rgba(255,255,255,0.4)', margin: 0, fontSize: '11px' }}>{slot.set_time} · {slot.genre}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Success/Error message */}
      {status && (
        <div style={{ background: status === 'success' ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)', border: `1px solid ${status === 'success' ? 'rgba(34,197,94,0.4)' : 'rgba(239,68,68,0.4)'}`, borderRadius: '0.75rem', padding: '12px 16px', color: status === 'success' ? '#86efac' : '#fca5a5', fontSize: '13px', fontWeight: 600, marginBottom: 14, textAlign: 'center' }}>
          {message}
        </div>
      )}

      {/* Join form */}
      {!status && (
        <div style={cardStyle}>
          <h2 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 4, fontSize: '1.1rem' }}>
            {myInvite ? '📨 You\'ve Been Invited!' : '🎸 Request to Play'}
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', marginBottom: 16 }}>
            {myInvite ? 'The promoter has invited you to play. Fill in your details below.' : 'Fill in your details and the promoter will review your request.'}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={labelStyle}>ARTIST / BAND NAME *</label>
              <input style={inputStyle} value={form.artist_name} onChange={e => setForm({...form, artist_name: e.target.value})} placeholder="Your band name" />
            </div>
            <div>
              <label style={labelStyle}>GENRE *</label>
              <select style={inputStyle} value={form.genre} onChange={e => setForm({...form, genre: e.target.value})}>
                {GENRES.map(g => <option key={g} value={g}>{g.replace('_',' ')}</option>)}
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>PREFERRED SET TIME</label>
                <input style={inputStyle} placeholder="9:00 PM" value={form.set_time} onChange={e => setForm({...form, set_time: e.target.value})} />
              </div>
              <div>
                <label style={labelStyle}>SET LENGTH (MIN)</label>
                <input type="number" style={inputStyle} value={form.set_length} onChange={e => setForm({...form, set_length: Number(e.target.value)})} />
              </div>
            </div>

            {/* Invite code — only show if not already invited */}
            {!myInvite && (
              <div>
                <label style={labelStyle}>INVITE CODE (if you have one)</label>
                <input style={inputStyle} placeholder="e.g. ROCK42" value={inviteCode} onChange={e => setInviteCode(e.target.value.toUpperCase())} maxLength={6} />
                <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', marginTop: 4 }}>No code? The promoter can still approve your request manually.</p>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
            {myInvite ? (
              <>
                <button onClick={() => handleRespondToInvite(true)} disabled={loading} style={{ flex: 1, padding: '12px', background: 'linear-gradient(135deg,#22c55e,#16a34a)', border: 'none', borderRadius: 999, color: 'white', fontWeight: 800, fontSize: '14px', cursor: 'pointer' }}>
                  ✓ Accept Invite
                </button>
                <button onClick={() => handleRespondToInvite(false)} disabled={loading} style={{ flex: 1, padding: '12px', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 999, color: '#fca5a5', fontWeight: 700, fontSize: '14px', cursor: 'pointer' }}>
                  ✕ Decline
                </button>
              </>
            ) : (
              <button onClick={handleRequest} disabled={loading || !form.artist_name} style={{ flex: 1, padding: '12px', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)', border: 'none', borderRadius: 999, color: 'white', fontWeight: 800, fontSize: '14px', cursor: 'pointer', opacity: !form.artist_name ? 0.5 : 1 }}>
                {loading ? 'Sending...' : '🎸 Request to Play'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
