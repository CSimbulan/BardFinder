import React, { useState, useEffect } from 'react'
import { useAuth } from '../lib/AuthContext'
import { submitHostingRequest } from '../lib/venueRequests'
import { getAllMasterEvents } from '../lib/events'

export default function HostingRequest({ venue, onClose, onSubmitted }) {
  const { user, profile } = useAuth()
  const [events, setEvents] = useState([])
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [form, setForm] = useState({ artist_name:'', genre:'', spotify_url:'', instagram:'', message:'' })
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (user) getAllMasterEvents(user.uid).then(setEvents).catch(()=>setEvents([]))
  }, [user])

  const GENRES = ['rock','pop','jazz','blues','indie','folk','electronic','hip_hop','punk','metal','r&b','country','other']

  const handleSubmit = async () => {
    if (!form.artist_name) return
    setSubmitting(true)
    setError(null)
    try {
      await submitHostingRequest(user.uid, venue.id, selectedEvent?.id, {
        event_name:  selectedEvent?.name || form.artist_name + ' Live',
        event_date:  selectedEvent?.date || 'TBD',
        artist_name: form.artist_name,
        genre:       form.genre,
        spotify_url: form.spotify_url,
        instagram:   form.instagram,
        message:     form.message,
      })
      setDone(true)
      onSubmitted?.()
    } catch(e) {
      setError(e.message)
    }
    setSubmitting(false)
  }

  const inputStyle = { width:'100%', padding:'10px 14px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:'0.875rem', color:'white', fontSize:'13px', outline:'none', colorScheme:'dark', boxSizing:'border-box' }

  if (done) return (
    <div style={{ padding:'2rem', textAlign:'center' }}>
      <div style={{ fontSize:'3rem', marginBottom:12 }}>🎸</div>
      <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.3rem', margin:'0 0 8px' }}>Request Sent!</h2>
      <p style={{ color:'rgba(255,255,255,0.5)', fontSize:'13px', lineHeight:1.7, margin:'0 0 20px' }}>
        {venue.name} will review your request. You'll be notified when they respond.
      </p>
      <button onClick={onClose} style={{ padding:'12px 28px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer' }}>Done</button>
    </div>
  )

  return (
    <div style={{ padding:'1.5rem' }}>
      <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.2rem', margin:'0 0 4px' }}>
        Request to Play at {venue.name}
      </h2>
      <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:'0 0 18px' }}>
        Tell them about your act. They'll review and get back to you.
      </p>

      {error && <div style={{ background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', borderRadius:'0.875rem', padding:'10px 14px', marginBottom:12 }}><p style={{ color:'#fca5a5', fontSize:'13px', margin:0 }}>⚠️ {error}</p></div>}

      <div style={{ display:'flex', flexDirection:'column', gap:12, marginBottom:16 }}>

        {/* Link existing event */}
        {events.length > 0 && (
          <div>
            <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 8px' }}>LINK AN EXISTING EVENT (optional)</p>
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {events.map(ev => (
                <button key={ev.id} onClick={() => setSelectedEvent(selectedEvent?.id===ev.id ? null : ev)} style={{ padding:'10px 14px', background:selectedEvent?.id===ev.id?'rgba(34,211,238,0.15)':'rgba(255,255,255,0.04)', border:`1px solid ${selectedEvent?.id===ev.id?'rgba(34,211,238,0.5)':'rgba(255,255,255,0.1)'}`, borderRadius:'0.875rem', color:'white', textAlign:'left', cursor:'pointer' }}>
                  <p style={{ fontWeight:700, margin:'0 0 2px', fontSize:'13px' }}>{ev.name}</p>
                  <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'11px', margin:0 }}>{ev.date}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>ARTIST / BAND NAME *</p>
          <input style={inputStyle} value={form.artist_name} onChange={e=>setForm({...form,artist_name:e.target.value})} placeholder="Your stage name or band name"/>
        </div>

        <div>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 8px' }}>GENRE</p>
          <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
            {GENRES.map(g => (
              <button key={g} onClick={()=>setForm({...form,genre:g})} style={{ padding:'4px 12px', borderRadius:999, fontSize:'11px', fontWeight:700, border:'1px solid', cursor:'pointer', textTransform:'capitalize', background:form.genre===g?'rgba(34,211,238,0.15)':'rgba(255,255,255,0.04)', color:form.genre===g?'#22d3ee':'rgba(255,255,255,0.45)', borderColor:form.genre===g?'rgba(34,211,238,0.5)':'rgba(255,255,255,0.1)' }}>
                {g}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>SPOTIFY LINK (optional but recommended)</p>
          <input style={inputStyle} value={form.spotify_url} onChange={e=>setForm({...form,spotify_url:e.target.value})} placeholder="https://open.spotify.com/artist/..."/>
        </div>

        <div>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>INSTAGRAM (optional)</p>
          <input style={inputStyle} value={form.instagram} onChange={e=>setForm({...form,instagram:e.target.value})} placeholder="@yourband"/>
        </div>

        <div>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>MESSAGE TO VENUE (optional)</p>
          <textarea style={{...inputStyle, resize:'none', height:80}} value={form.message} onChange={e=>setForm({...form,message:e.target.value})} placeholder="Tell them about your act, what dates you're available, what you're looking for..."/>
        </div>
      </div>

      <div style={{ display:'flex', gap:8 }}>
        <button onClick={handleSubmit} disabled={submitting||!form.artist_name} style={{ flex:2, padding:'13px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', opacity:submitting?0.7:1, fontFamily:'Poppins,sans-serif' }}>
          {submitting?'Sending...':'Send Request 🎸'}
        </button>
        <button onClick={onClose} style={{ flex:1, padding:'13px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:999, color:'rgba(255,255,255,0.5)', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>
          Cancel
        </button>
      </div>
    </div>
  )
}
