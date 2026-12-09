import React, { useState, useEffect } from 'react'
import { useAuth } from '../lib/AuthContext'
import { db } from '../lib/firebase'
import {
  collection, query, where, getDocs, doc,
  updateDoc, deleteDoc, serverTimestamp, orderBy
} from 'firebase/firestore'
import { seedVenuesToFirebase } from '../lib/seedVenues'
import { useNavigate } from 'react-router-dom'

// ⚠️ Add your Google account email here to protect the admin page
const ADMIN_EMAILS = ['YOUR_EMAIL@gmail.com']


// ── Venue Dashboard Activation ──────────────────────────
function VenueActivation() {
  const [venueId, setVenueId] = useState('')
  const [email, setEmail] = useState('')
  const [activating, setActivating] = useState(false)
  const [toast, setToast] = useState(null)

  const { db } = require('../lib/firebase')
  const showToast = (msg, type='success') => { setToast({msg,type}); setTimeout(()=>setToast(null),3000) }

  const handleActivate = async () => {
    if (!venueId || !email) return
    setActivating(true)
    try {
      const { addDoc, collection, serverTimestamp } = await import('firebase/firestore')
      await addDoc(collection(db, 'venue_claims'), {
        venue_id: venueId,
        contact_email: email,
        status: 'approved',
        activated_by_admin: true,
        created_at: serverTimestamp(),
        approved_at: serverTimestamp(),
      })
      showToast('✓ Venue dashboard activated! Send login link to ' + email)
      setVenueId(''); setEmail('')
    } catch(e) {
      showToast('Error: ' + e.message, 'error')
    }
    setActivating(false)
  }

  const inputStyle = { width:'100%', padding:'10px 14px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:'0.875rem', color:'white', fontSize:'13px', outline:'none', colorScheme:'dark', boxSizing:'border-box', marginBottom:8 }

  return (
    <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(168,85,247,0.3)', borderRadius:'1.25rem', padding:'1.25rem', marginBottom:16 }}>
      {toast && <div style={{ background:toast.type==='success'?'#22c55e':'#ef4444', color:'white', padding:'10px 14px', borderRadius:'0.75rem', marginBottom:10, fontSize:'13px', fontWeight:700 }}>{toast.msg}</div>}
      <h3 style={{ color:'#d8b4fe', fontFamily:'Poppins,sans-serif', fontWeight:800, margin:'0 0 12px' }}>🏛️ Activate Venue Dashboard</h3>
      <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:'0 0 12px' }}>Use this when you've visited a venue in person and want to give them dashboard access.</p>
      <input style={inputStyle} placeholder="Venue ID (e.g. el-mocambo)" value={venueId} onChange={e=>setVenueId(e.target.value)}/>
      <input style={inputStyle} placeholder="Venue manager email" value={email} onChange={e=>setEmail(e.target.value)} type="email"/>
      <button onClick={handleActivate} disabled={activating||!venueId||!email} style={{ width:'100%', padding:'11px', background:'linear-gradient(135deg,#a855f7,#7c3aed)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'13px', cursor:'pointer', opacity:activating?0.7:1 }}>
        {activating ? 'Activating...' : '✓ Activate Dashboard'}
      </button>
    </div>
  )
}

export default function AdminPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState('venues')
  const [venueSubmissions, setVenueSubmissions] = useState([])
  const [pendingSlots, setPendingSlots] = useState([])
  const [allEvents, setAllEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [seedLog, setSeedLog] = useState([])
  const [seeding, setSeeding] = useState(false)
  const [seedDone, setSeedDone] = useState(false)
  const [stats, setStats] = useState({ venues: 0, events: 0, users: 0, rsvps: 0 })

  const isAdmin = user && ADMIN_EMAILS.includes(user.email)

  useEffect(() => { if (isAdmin) loadAll() }, [isAdmin])

  const loadAll = async () => {
    setLoading(true)
    try {
      // Venue submissions
      const vs = await getDocs(query(collection(db, 'venue_submissions'), orderBy('created_at', 'desc')))
      setVenueSubmissions(vs.docs.map(d => ({ id: d.id, ...d.data() })))

      // Pending band slots
      const ps = await getDocs(query(collection(db, 'band_slots'), where('status', '==', 'pending')))
      setPendingSlots(ps.docs.map(d => ({ id: d.id, ...d.data() })))

      // All master events
      const ev = await getDocs(query(collection(db, 'master_events'), orderBy('created_at', 'desc')))
      setAllEvents(ev.docs.map(d => ({ id: d.id, ...d.data() })))

      // Stats
      const [venues, rsvps] = await Promise.all([
        getDocs(collection(db, 'venues')),
        getDocs(collection(db, 'rsvps')),
      ])
      setStats({ venues: venues.size, events: ev.size, rsvps: rsvps.size })
    } catch (e) { console.error(e) }
    setLoading(false)
  }

  const approveVenue = async (submission) => {
    try {
      // Add to approved venues collection
      await updateDoc(doc(db, 'venue_submissions', submission.id), { status: 'approved', reviewed_at: serverTimestamp() })
      // Create actual venue
      const { setDoc } = await import('firebase/firestore')
      await setDoc(doc(db, 'venues', submission.id), {
        name: submission.name,
        address: submission.address,
        venue_type: submission.venue_type,
        phone: submission.phone || '',
        website: submission.website || '',
        instagram: submission.instagram || '',
        facebook: submission.facebook || '',
        description: submission.description || '',
        latitude: submission.latitude || null,
        longitude: submission.longitude || null,
        approved: true,
        is_supporter: false,
        qr_points: 10,
        owner_uid: submission.submitted_by?.uid || null,
        created_at: serverTimestamp(),
      })
      loadAll()
    } catch (e) { alert('Error: ' + e.message) }
  }

  const rejectVenue = async (id) => {
    await updateDoc(doc(db, 'venue_submissions', id), { status: 'rejected', reviewed_at: serverTimestamp() })
    loadAll()
  }

  const deleteEvent = async (id) => {
    if (!confirm('Delete this event?')) return
    await deleteDoc(doc(db, 'master_events', id))
    loadAll()
  }

  const handleSeed = async () => {
    if (!confirm(`This will add all 33 Toronto venues to Firebase. Continue?`)) return
    setSeeding(true)
    setSeedLog([])
    const results = await seedVenuesToFirebase((msg) => setSeedLog(prev => [...prev, msg]))
    setSeedLog(prev => [...prev, `\n🎉 Done! ${results.success} venues added, ${results.failed} failed.`])
    setSeeding(false)
    setSeedDone(true)
    loadAll()
  }

  if (!user) return <div style={{ padding: '2rem', color: 'white', textAlign: 'center' }}>Please sign in.</div>
  if (!isAdmin) return (
    <div style={{ padding: '2rem', color: 'white', textAlign: 'center' }}>
      <div style={{ fontSize: '3rem', marginBottom: 12 }}>🔒</div>
      <h2 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900 }}>Admin Only</h2>
      <p style={{ color: 'rgba(255,255,255,0.4)' }}>Add your email to ADMIN_EMAILS in Admin.jsx</p>
      <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '12px', marginTop: 8 }}>Signed in as: {user.email}</p>
    </div>
  )

  const cardStyle = { background: 'rgba(10,10,30,0.85)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem', padding: '1.25rem', marginBottom: 12 }

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 700, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.8rem' }}>🛠️ Admin</h1>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>GigFinder control panel</p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 20 }}>
        {[
          { label: 'Venues', value: stats.venues, icon: '🏛️', color: '#22d3ee' },
          { label: 'Events', value: stats.events, icon: '🎤', color: '#a855f7' },
          { label: 'RSVPs', value: stats.rsvps, icon: '✅', color: '#22c55e' },
          { label: 'Pending', value: venueSubmissions.filter(v => v.status === 'pending').length, icon: '⏳', color: '#fbbf24' },
        ].map(s => (
          <div key={s.label} style={{ ...cardStyle, marginBottom: 0, textAlign: 'center', padding: '1rem 0.5rem' }}>
            <div style={{ fontSize: '1.4rem', marginBottom: 4 }}>{s.icon}</div>
            <div style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, fontSize: '1.5rem', color: s.color }}>{s.value}</div>
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '10px', fontWeight: 700 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, overflowX: 'auto' }} className="no-scrollbar">
        {[
          ['venues', `🏛️ Venues (${venueSubmissions.filter(v=>v.status==='pending').length})`],
          ['events', `🎤 Events (${allEvents.length})`],
          ['bands', `🎸 Band Requests (${pendingSlots.length})`],
          ['seed', '🌱 Seed Data'],
        ].map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '8px 14px', borderRadius: 999, fontWeight: 700, fontSize: '12px',
            border: '1px solid', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0,
            background: tab === t ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(10,10,30,0.6)',
            color: tab === t ? 'white' : 'rgba(255,255,255,0.5)',
            borderColor: tab === t ? '#22d3ee' : 'rgba(255,255,255,0.1)',
          }}>{label}</button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <div style={{ width: 32, height: 32, border: '3px solid rgba(34,211,238,0.3)', borderTop: '3px solid #22d3ee', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto' }} />
        </div>
      ) : (
        <>
          {/* VENUE SUBMISSIONS */}
          {tab === 'venues' && (
            <>
              {venueSubmissions.length === 0 ? (
                <div style={{ ...cardStyle, textAlign: 'center', padding: '2rem' }}>
                  <p style={{ color: 'rgba(255,255,255,0.4)' }}>No venue submissions yet</p>
                </div>
              ) : venueSubmissions.map(v => (
                <div key={v.id} style={{ ...cardStyle, border: `1px solid ${v.status === 'pending' ? 'rgba(251,191,36,0.3)' : v.status === 'approved' ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, margin: 0, fontSize: '1rem' }}>{v.name}</h3>
                        <span style={{ background: v.status === 'pending' ? 'rgba(251,191,36,0.2)' : v.status === 'approved' ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)', border: `1px solid ${v.status === 'pending' ? 'rgba(251,191,36,0.4)' : v.status === 'approved' ? 'rgba(34,197,94,0.4)' : 'rgba(239,68,68,0.4)'}`, borderRadius: 999, padding: '1px 8px', fontSize: '10px', fontWeight: 700, color: v.status === 'pending' ? '#fbbf24' : v.status === 'approved' ? '#86efac' : '#fca5a5', textTransform: 'capitalize' }}>
                          {v.status}
                        </span>
                        {v.is_secure_venue_type && <span style={{ background: 'rgba(168,85,247,0.2)', border: '1px solid rgba(168,85,247,0.4)', borderRadius: 999, padding: '1px 8px', fontSize: '10px', fontWeight: 700, color: '#d8b4fe' }}>🔒 Secure</span>}
                      </div>
                      <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', margin: '0 0 3px', textTransform: 'capitalize' }}>{v.venue_type?.replace('_', ' ')} · {v.address}</p>
                      <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', margin: 0 }}>By: {v.submitted_by?.email || 'Unknown'}</p>
                    </div>
                  </div>

                  {v.description && <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '12px', marginBottom: 8, lineHeight: 1.5 }}>{v.description}</p>}

                  {v.social_link && (
                    <a href={v.social_link} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 999, padding: '4px 12px', color: '#22d3ee', fontSize: '12px', fontWeight: 700, textDecoration: 'none', marginBottom: 10 }}>
                      🔗 View Social Link
                    </a>
                  )}

                  {v.confirmations && (
                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '0.75rem', padding: '8px 12px', marginBottom: 10, fontSize: '11px' }}>
                      <p style={{ color: 'rgba(255,255,255,0.4)', fontWeight: 700, margin: '0 0 4px', fontSize: '10px', letterSpacing: '0.1em' }}>LEGAL CONFIRMATIONS</p>
                      <p style={{ color: v.confirmations.confirm_accurate ? '#86efac' : '#fca5a5', margin: '0 0 2px' }}>{v.confirmations.confirm_accurate ? '✓' : '✗'} Info is accurate</p>
                      {v.is_secure_venue_type && <>
                        <p style={{ color: v.confirmations.confirm_18_plus ? '#86efac' : '#fca5a5', margin: '0 0 2px' }}>{v.confirmations.confirm_18_plus ? '✓' : '✗'} 18+ confirmed</p>
                        <p style={{ color: v.confirmations.confirm_legal ? '#86efac' : '#fca5a5', margin: 0 }}>{v.confirmations.confirm_legal ? '✓' : '✗'} Legal permission confirmed</p>
                      </>}
                      <p style={{ color: 'rgba(255,255,255,0.25)', margin: '4px 0 0', fontSize: '10px' }}>Confirmed at: {v.confirmations.confirmed_at}</p>
                    </div>
                  )}

                  {v.status === 'pending' && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => approveVenue(v)} style={{ flex: 1, padding: '9px', background: 'linear-gradient(135deg,#22c55e,#16a34a)', border: 'none', borderRadius: 999, color: 'white', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>✓ Approve</button>
                      <button onClick={() => rejectVenue(v.id)} style={{ flex: 1, padding: '9px', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 999, color: '#fca5a5', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>✕ Reject</button>
                    </div>
                  )}
                </div>
              ))}
            </>
          )}

          {/* ALL EVENTS */}
          {tab === 'events' && (
            allEvents.length === 0 ? (
              <div style={{ ...cardStyle, textAlign: 'center', padding: '2rem' }}>
                <p style={{ color: 'rgba(255,255,255,0.4)' }}>No events created yet</p>
              </div>
            ) : allEvents.map(ev => (
              <div key={ev.id} style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, margin: '0 0 3px', fontSize: '0.95rem' }}>{ev.event_name}</h3>
                    <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', margin: '0 0 2px' }}>{ev.venue_name} · {ev.date}</p>
                    <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', margin: 0 }}>Code: <strong style={{ color: '#fbbf24' }}>{ev.invite_code}</strong> · By: {ev.promoter_name || 'Unknown'}</p>
                  </div>
                  <button onClick={() => deleteEvent(ev.id)} style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 999, padding: '5px 10px', color: '#fca5a5', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}>Delete</button>
                </div>
              </div>
            ))
          )}

          {/* BAND REQUESTS */}
          {tab === 'bands' && (
            pendingSlots.length === 0 ? (
              <div style={{ ...cardStyle, textAlign: 'center', padding: '2rem' }}>
                <p style={{ color: 'rgba(255,255,255,0.4)' }}>No pending band requests</p>
              </div>
            ) : pendingSlots.map(slot => (
              <div key={slot.id} style={cardStyle}>
                <h3 style={{ color: 'white', fontWeight: 700, margin: '0 0 3px', fontSize: '0.95rem' }}>{slot.artist_name}</h3>
                <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', margin: '0 0 8px' }}>Event ID: {slot.event_id} · {slot.genre} · {slot.set_time}</p>
                <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', margin: 0 }}>Used code: {slot.invite_code_used || 'Direct invite'}</p>
              </div>
            ))
          )}

          {/* SEED DATA */}
          {tab === 'seed' && (
            <div>
              <div style={cardStyle}>
                <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 8, fontSize: '1rem' }}>🌱 Seed Toronto Venues to Firebase</h3>
                <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', marginBottom: 16, lineHeight: 1.6 }}>
                  Venues now come from OpenStreetMap: run `npm run sync:venues` (or the weekly "Sync venues" GitHub Action), which also creates these 33 hand-picked venues if they're missing. Only use this button to reset the 33 hand-picked venues to the values in mockData.
                </p>
                {seedDone ? (
                  <div style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: '0.75rem', padding: '10px 14px', color: '#86efac', fontWeight: 700, fontSize: '13px', marginBottom: 12 }}>
                    ✅ Venues seeded successfully! Check Firebase console to verify.
                  </div>
                ) : (
                  <button onClick={handleSeed} disabled={seeding} style={{ width: '100%', padding: '13px', background: seeding ? 'rgba(255,255,255,0.1)' : 'linear-gradient(135deg,#22d3ee,#3b82f6)', border: 'none', borderRadius: 999, color: 'white', fontWeight: 800, fontSize: '14px', cursor: seeding ? 'not-allowed' : 'pointer', fontFamily: 'Poppins,sans-serif' }}>
                    {seeding ? '⏳ Seeding...' : '🌱 Seed 33 Venues to Firebase'}
                  </button>
                )}

                {seedLog.length > 0 && (
                  <div style={{ marginTop: 14, background: 'rgba(0,0,0,0.3)', borderRadius: '0.75rem', padding: '12px', maxHeight: 300, overflowY: 'auto', fontFamily: 'monospace', fontSize: '12px' }}>
                    {seedLog.map((line, i) => (
                      <p key={i} style={{ margin: '0 0 3px', color: line.includes('✅') ? '#86efac' : line.includes('❌') ? '#fca5a5' : 'rgba(255,255,255,0.5)' }}>{line}</p>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ ...cardStyle, background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.2)' }}>
                <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '12px', margin: 0, lineHeight: 1.6 }}>
                  ⚠️ <strong style={{ color: 'rgba(255,255,255,0.7)' }}>Before seeding:</strong> This replaces the 33 hand-picked venue documents completely, including details added by the OpenStreetMap sync, until the next sync runs. Make sure your Firestore rules allow writes.
                </p>
              </div>
            </div>
          )}
        </>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
