import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { useRSVP } from '../lib/rsvp'
import { TORONTO_EVENTS, TORONTO_VENUES } from '../data/mockData'
import { db } from '../lib/firebase'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { format } from 'date-fns'
import QRScanner from '../components/map/QRScanner'
import { EventCardSkeleton } from '../components/Skeleton'

const venueMap = Object.fromEntries(TORONTO_VENUES.map(v => [v.id, v]))

export default function MyEventsPage() {
  const { user, profile, updateProfile } = useAuth()
  const { rsvps, toggleRSVP } = useRSVP()
  const [tab, setTab] = useState('going')
  const [myEvents, setMyEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [scanningEvent, setScanningEvent] = useState(null)
  const [checkInMsg, setCheckInMsg] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const touchStartY = useRef(null)
  const navigate = useNavigate()

  const today = new Date().toISOString().split('T')[0]
  const rsvpEventIds = Object.keys(rsvps)
  const rsvpEvents = TORONTO_EVENTS.filter(e => rsvpEventIds.includes(e.id))
  const upcomingRSVPs = rsvpEvents.filter(e => e.date >= today).sort((a,b) => new Date(a.date)-new Date(b.date))
  const pastRSVPs = rsvpEvents.filter(e => e.date < today)

  useEffect(() => { if (user) loadMyEvents() }, [user])

  const loadMyEvents = async () => {
    try {
      const q = query(collection(db,'master_events'), where('promoter_uid','==',user.uid))
      const snap = await getDocs(q)
      setMyEvents(snap.docs.map(d => ({ id:d.id, ...d.data() })))
    } catch(e) { console.error(e) }
    setLoading(false)
  }

  // Pull to refresh
  const handleTouchStart = (e) => { touchStartY.current = e.touches[0].clientY }
  const handleTouchEnd = async (e) => {
    if (!touchStartY.current) return
    const diff = e.changedTouches[0].clientY - touchStartY.current
    if (diff > 80 && !refreshing) {
      setRefreshing(true)
      if (navigator.vibrate) navigator.vibrate(10)
      await loadMyEvents()
      setTimeout(() => setRefreshing(false), 800)
    }
    touchStartY.current = null
  }

  const handleQRScan = async (data) => {
    setScanningEvent(null)
    const pts = 25
    if (user) await updateProfile({ points:(profile?.points||0)+pts })
    setCheckInMsg(`🎉 Checked in! +${pts} points`)
    setTimeout(() => setCheckInMsg(null), 4000)
  }

  const card = { background:'rgba(10,10,30,0.85)', backdropFilter:'blur(12px)', border:'1px solid rgba(34,211,238,0.12)', borderRadius:'1.25rem', padding:'1rem', marginBottom:10 }

  return (
    <div className="page-enter" style={{ padding:'1rem 1rem 6rem', maxWidth:700, margin:'0 auto' }} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      {scanningEvent && <QRScanner onScan={handleQRScan} onClose={() => setScanningEvent(null)} />}

      {checkInMsg && (
        <div className="toast" style={{ background:'linear-gradient(135deg,#22d3ee,#3b82f6)', color:'white' }}>{checkInMsg}</div>
      )}

      {/* Pull to refresh indicator */}
      {refreshing && (
        <div className="ptr-indicator">
          <div style={{ width:16, height:16, border:'2px solid rgba(34,211,238,0.3)', borderTop:'2px solid #22d3ee', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
          REFRESHING...
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      )}

      <div style={{ textAlign:'center', marginBottom:20 }}>
        <h1 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'2rem', margin:'0 0 4px' }}>🎵 My Events</h1>
        <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'11px' }}>Pull down to refresh</p>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:8, marginBottom:16 }}>
        {[['going',`✅ Going (${upcomingRSVPs.length})`],['managing',`🎤 My Shows (${myEvents.length})`],['past',`📅 Past (${pastRSVPs.length})`]].map(([t,label]) => (
          <button key={t} onClick={() => setTab(t)} style={{ flex:1, padding:'8px 4px', borderRadius:999, fontWeight:700, fontSize:'11px', border:'1px solid', cursor:'pointer', background: tab===t ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(10,10,30,0.6)', color: tab===t ? 'white' : 'rgba(255,255,255,0.5)', borderColor: tab===t ? '#22d3ee' : 'rgba(255,255,255,0.1)' }}>{label}</button>
        ))}
      </div>

      {/* Going tab */}
      {tab === 'going' && (
        loading ? Array.from({length:3}).map((_,i) => <EventCardSkeleton key={i} />) :
        upcomingRSVPs.length === 0 ? (
          <div style={{ textAlign:'center', padding:'4rem 2rem' }}>
            <div style={{ fontSize:'4rem', marginBottom:12, animation:'float-note 3s ease-in-out infinite', '--dur':'3s' }}>🎵</div>
            <p style={{ color:'rgba(255,255,255,0.5)', fontWeight:700, fontSize:'1rem', marginBottom:6 }}>No upcoming shows</p>
            <p style={{ color:'rgba(255,255,255,0.25)', fontSize:'13px', marginBottom:20 }}>Tap "I'm Going" on any show to save it here</p>
            <button onClick={() => navigate('/discover')} style={{ background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, padding:'11px 22px', color:'white', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>
              Browse Shows →
            </button>
          </div>
        ) : upcomingRSVPs.map(e => {
          const venue = venueMap[e.venue_id]
          const isToday = e.date === today
          return (
            <div key={e.id} style={{ ...card, border:`1px solid ${isToday ? 'rgba(251,191,36,0.3)' : 'rgba(34,211,238,0.12)'}`, boxShadow: isToday ? '0 4px 20px rgba(251,191,36,0.1)' : 'none' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                <div>
                  {isToday && <span style={{ background:'linear-gradient(135deg,#fbbf24,#f59e0b)', borderRadius:999, padding:'2px 8px', fontSize:'10px', fontWeight:800, color:'white', display:'inline-block', marginBottom:4 }}>TONIGHT</span>}
                  <button onClick={() => navigate(`/artist/${encodeURIComponent(e.artist_name)}`)} style={{ background:'none', border:'none', padding:0, cursor:'pointer', textAlign:'left' }}>
                    <h3 style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'1rem', margin:'0 0 3px' }}>{e.artist_name}</h3>
                  </button>
                  <Link to={`/venue/${e.venue_id}`} style={{ textDecoration:'none' }}>
                    <p style={{ color:'#22d3ee', fontSize:'12px', margin:'0 0 2px', fontWeight:600 }}>{venue?.name}</p>
                  </Link>
                  <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'11px', margin:0 }}>
                    {(() => { try { return format(new Date(e.date+'T00:00:00'),'EEE, MMM d') } catch { return e.date } })()} · {e.start_time}
                  </p>
                </div>
                <button onClick={() => toggleRSVP(e.id)} style={{ background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.2)', borderRadius:999, padding:'4px 10px', color:'#fca5a5', fontWeight:700, fontSize:'11px', cursor:'pointer' }}>Remove</button>
              </div>

              {/* QR scan — only on show day */}
              {isToday && (
                <button onClick={() => { if (navigator.vibrate) navigator.vibrate(15); setScanningEvent(e.id) }} style={{ width:'100%', padding:'11px', background:'linear-gradient(135deg,#a855f7,#ec4899)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'13px', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8, boxShadow:'0 4px 20px rgba(168,85,247,0.4)', animation:'qr-pulse 2s ease-in-out infinite' }}>
                  📷 I'm Here — Scan QR to Check In
                </button>
              )}
            </div>
          )
        })
      )}

      {/* Managing tab */}
      {tab === 'managing' && (
        <>
          <button onClick={() => navigate('/create-event')} style={{ width:'100%', padding:'13px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', marginBottom:14, fontFamily:'Poppins,sans-serif', boxShadow:'0 4px 16px rgba(34,211,238,0.3)' }}>
            + Create New Event
          </button>
          {loading ? Array.from({length:2}).map((_,i) => <EventCardSkeleton key={i} />) :
           myEvents.length === 0 ? (
            <div style={{ textAlign:'center', padding:'3rem' }}>
              <div style={{ fontSize:'3rem', marginBottom:12 }}>🎤</div>
              <p style={{ color:'rgba(255,255,255,0.4)', fontWeight:700 }}>No events yet</p>
              <p style={{ color:'rgba(255,255,255,0.25)', fontSize:'13px' }}>Create your first event above!</p>
            </div>
          ) : myEvents.map(ev => (
            <div key={ev.id} style={card}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                <div>
                  <h3 style={{ color:'white', fontFamily:'Poppins,sans-serif', fontWeight:800, margin:'0 0 3px' }}>{ev.event_name}</h3>
                  <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>{ev.venue_name} · {ev.date}</p>
                </div>
                <span className="pill pill-gold">{ev.invite_code}</span>
              </div>
              <div style={{ display:'flex', gap:8 }}>
                <Link to={`/event/${ev.id}`} style={{ flex:1, padding:'9px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, color:'white', fontWeight:700, fontSize:'12px', textDecoration:'none', textAlign:'center' }}>Manage</Link>
                <Link to={`/event/${ev.id}/analytics`} style={{ flex:1, padding:'9px', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:999, color:'rgba(255,255,255,0.6)', fontWeight:700, fontSize:'12px', textDecoration:'none', textAlign:'center' }}>Analytics</Link>
              </div>
            </div>
          ))}
        </>
      )}

      {/* Past tab */}
      {tab === 'past' && (
        pastRSVPs.length === 0 ? (
          <div style={{ textAlign:'center', padding:'3rem' }}>
            <div style={{ fontSize:'3rem', marginBottom:12 }}>📅</div>
            <p style={{ color:'rgba(255,255,255,0.4)', fontWeight:700 }}>No past shows yet</p>
          </div>
        ) : pastRSVPs.map(e => {
          const venue = venueMap[e.venue_id]
          return (
            <Link key={e.id} to={`/venue/${e.venue_id}`} style={{ textDecoration:'none' }}>
              <div style={{ ...card, opacity:0.6 }}>
                <h3 style={{ color:'white', fontFamily:'Poppins,sans-serif', fontWeight:800, margin:'0 0 2px', fontSize:'0.95rem' }}>{e.artist_name}</h3>
                <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>{venue?.name} · {e.date}</p>
              </div>
            </Link>
          )
        })
      )}

      <style>{`
        @keyframes qr-pulse { 0%,100%{box-shadow:0 4px 20px rgba(168,85,247,0.4);} 50%{box-shadow:0 4px 28px rgba(168,85,247,0.7);} }
        @keyframes float-note { 0%,100%{transform:translateY(0);} 50%{transform:translateY(-12px);} }
      `}</style>
    </div>
  )
}
