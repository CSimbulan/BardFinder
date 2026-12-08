import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { getVenueClaim, getVenueHostingRequests, getVenueHostingRequestCount, approveHostingRequest, declineHostingRequest, postOpenSlot, getVenueOpenSlots } from '../lib/venueRequests'
import { TORONTO_VENUES } from '../data/mockData'
import PageHeader from '../components/PageHeader'

const GENRE_COLORS = { rock:'#ef4444', pop:'#ec4899', jazz:'#f59e0b', blues:'#3b82f6', electronic:'#a855f7', hip_hop:'#f97316', folk:'#84cc16', indie:'#22d3ee', default:'#22d3ee' }

export default function VenueDashboard() {
  const { id } = useParams()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [claim, setClaim] = useState(null)
  const [requests, setRequests] = useState([])
  const [openSlots, setOpenSlots] = useState([])
  const [requestCount, setRequestCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('requests')
  const [isVenuePro] = useState(profile?.tier === 'venue_pro')
  const [toast, setToast] = useState(null)
  const [showNewSlot, setShowNewSlot] = useState(false)
  const [newSlot, setNewSlot] = useState({ title:'', date:'', genres:[], pay:'', description:'' })

  const venue = TORONTO_VENUES.find(v => v.id === id)

  const showToast = (msg, type='success') => { setToast({msg,type}); setTimeout(()=>setToast(null),3000) }

  useEffect(() => { loadData() }, [id])

  const loadData = async () => {
    try {
      const [cl, reqs, count, slots] = await Promise.all([
        getVenueClaim(id).catch(()=>null),
        getVenueHostingRequests(id).catch(()=>[]),
        getVenueHostingRequestCount(id).catch(()=>0),
        getVenueOpenSlots(id).catch(()=>[]),
      ])
      setClaim(cl)
      setRequests(reqs)
      setRequestCount(count)
      setOpenSlots(slots)
    } catch(e) { console.error(e) }
    setLoading(false)
  }

  const handleApprove = async (req) => {
    await approveHostingRequest(req.id)
    showToast(`✓ ${req.artist_name} approved!`)
    loadData()
  }

  const handleDecline = async (req) => {
    await declineHostingRequest(req.id)
    showToast('Request declined')
    loadData()
  }

  const handlePostSlot = async () => {
    if (!newSlot.title || !newSlot.date) return
    await postOpenSlot(id, user.uid, newSlot)
    showToast('Open slot posted!')
    setShowNewSlot(false)
    setNewSlot({ title:'', date:'', genres:[], pay:'', description:'' })
    loadData()
  }

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'100vh' }}>
      <div style={{ width:40, height:40, border:'4px solid rgba(34,211,238,0.3)', borderTop:'4px solid #22d3ee', borderRadius:'50%', animation:'spin 1s linear infinite' }}/>
    </div>
  )

  if (!claim || claim.user_id !== user?.uid) return (
    <div style={{ padding:'2rem', textAlign:'center' }}>
      <p style={{ color:'rgba(255,255,255,0.5)', marginBottom:16 }}>You don't have access to this venue dashboard.</p>
      <Link to={`/venue/${id}`} style={{ color:'#22d3ee', fontWeight:700, textDecoration:'none' }}>← Back to Venue</Link>
    </div>
  )

  const inputStyle = { width:'100%', padding:'10px 14px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:'0.875rem', color:'white', fontSize:'13px', outline:'none', colorScheme:'dark', boxSizing:'border-box' }

  const pendingRequests = requests.filter(r => r.status === 'pending')
  const approvedRequests = requests.filter(r => r.status === 'approved')

  return (
    <div className="page-enter" style={{ paddingBottom:'6rem', maxWidth:700, margin:'0 auto' }}>
      {toast && <div className="toast" style={{ background: toast.type==='success'?'linear-gradient(135deg,#22c55e,#16a34a)':'linear-gradient(135deg,#ef4444,#dc2626)', color:'white' }}>{toast.msg}</div>}

      <PageHeader title={venue?.name || 'Venue Dashboard'} subtitle="Venue Manager" />

      <div style={{ padding:'1rem' }}>

        {/* Stats row */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10, marginBottom:14 }}>
          {[
            { label:'REQUESTS', value:requestCount, color:'#22d3ee', icon:'🎸' },
            { label:'APPROVED', value:approvedRequests.length, color:'#22c55e', icon:'✅' },
            { label:'OPEN SLOTS', value:openSlots.length, color:'#fbbf24', icon:'📋' },
          ].map(s => (
            <div key={s.label} style={{ background:`${s.color}10`, border:`1px solid ${s.color}30`, borderRadius:'1rem', padding:'12px', textAlign:'center' }}>
              <div style={{ fontSize:'1.2rem', marginBottom:4 }}>{s.icon}</div>
              <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.3rem', margin:'0 0 2px' }}>{s.value}</p>
              <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'9px', fontWeight:700, letterSpacing:'0.1em', margin:0 }}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* Venue Pro locked banner */}
        {!isVenuePro && (
          <div style={{ background:'linear-gradient(135deg,rgba(168,85,247,0.15),rgba(139,92,246,0.08))', border:'1px solid rgba(168,85,247,0.3)', borderRadius:'1.25rem', padding:'14px 16px', marginBottom:14, display:'flex', alignItems:'center', gap:12 }}>
            <span style={{ fontSize:'1.5rem', flexShrink:0 }}>🔒</span>
            <div style={{ flex:1 }}>
              <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', margin:'0 0 2px', fontSize:'14px' }}>
                {pendingRequests.length > 0 ? `${pendingRequests.length} band${pendingRequests.length!==1?'s':''} want to play here` : 'Upgrade to Venue Pro'}
              </p>
              <p style={{ color:'rgba(255,255,255,0.45)', fontSize:'12px', margin:0 }}>
                Approve requests, post open slots, message past visitors
              </p>
            </div>
            <button style={{ background:'linear-gradient(135deg,#a855f7,#7c3aed)', border:'none', borderRadius:999, padding:'7px 14px', color:'white', fontWeight:800, fontSize:'12px', cursor:'pointer', flexShrink:0 }}>
              $39/mo
            </button>
          </div>
        )}

        {/* Tabs */}
        <div style={{ display:'flex', gap:8, marginBottom:14 }}>
          {[
            ['requests', `🎸 Requests (${pendingRequests.length})`],
            ['approved', `✅ Approved (${approvedRequests.length})`],
            ['slots',    `📋 Open Slots`],
          ].map(([t,label]) => (
            <button key={t} onClick={()=>setActiveTab(t)} style={{ flex:1, padding:'9px 6px', borderRadius:999, fontWeight:700, fontSize:'11px', border:'1px solid', cursor:'pointer', background:activeTab===t?'linear-gradient(135deg,#22d3ee,#3b82f6)':'rgba(10,10,30,0.6)', color:activeTab===t?'white':'rgba(255,255,255,0.5)', borderColor:activeTab===t?'#22d3ee':'rgba(255,255,255,0.1)' }}>
              {label}
            </button>
          ))}
        </div>

        {/* Requests tab */}
        {activeTab === 'requests' && (
          <div>
            {pendingRequests.length === 0 ? (
              <div style={{ textAlign:'center', padding:'2rem', color:'rgba(255,255,255,0.3)', fontSize:'13px' }}>
                <div style={{ fontSize:'2.5rem', marginBottom:10, opacity:0.4 }}>🎸</div>
                No pending requests yet
              </div>
            ) : pendingRequests.map(req => (
              <div key={req.id} style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1.25rem', padding:'14px', marginBottom:10 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                  <div>
                    <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'15px', margin:'0 0 3px' }}>{req.artist_name}</p>
                    <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:'0 0 4px' }}>{req.event_name} · {req.event_date}</p>
                    {req.genre && <span style={{ background:`${GENRE_COLORS[req.genre]||GENRE_COLORS.default}20`, border:`1px solid ${GENRE_COLORS[req.genre]||GENRE_COLORS.default}40`, borderRadius:999, padding:'2px 8px', fontSize:'10px', color:GENRE_COLORS[req.genre]||GENRE_COLORS.default, fontWeight:700, textTransform:'capitalize' }}>{req.genre}</span>}
                  </div>
                  {!isVenuePro && <div style={{ background:'rgba(168,85,247,0.15)', border:'1px solid rgba(168,85,247,0.3)', borderRadius:999, padding:'3px 10px' }}><span style={{ color:'#d8b4fe', fontSize:'10px', fontWeight:700 }}>🔒 PRO</span></div>}
                </div>
                {req.message && <p style={{ color:'rgba(255,255,255,0.5)', fontSize:'12px', fontStyle:'italic', margin:'0 0 10px', lineHeight:1.5 }}>"{req.message}"</p>}
                <div style={{ display:'flex', gap:8 }}>
                  {req.spotify_url && <a href={req.spotify_url} target="_blank" rel="noreferrer" style={{ flex:1, padding:'8px', background:'rgba(30,215,96,0.1)', border:'1px solid rgba(30,215,96,0.25)', borderRadius:'0.75rem', color:'#1ed760', fontWeight:700, fontSize:'12px', textDecoration:'none', textAlign:'center' }}>🎧 Listen</a>}
                  {isVenuePro ? (
                    <>
                      <button onClick={()=>handleApprove(req)} style={{ flex:2, padding:'9px', background:'linear-gradient(135deg,#22c55e,#16a34a)', border:'none', borderRadius:'0.75rem', color:'white', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>✓ Approve</button>
                      <button onClick={()=>handleDecline(req)} style={{ flex:1, padding:'9px', background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', borderRadius:'0.75rem', color:'#fca5a5', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>Decline</button>
                    </>
                  ) : (
                    <button disabled style={{ flex:2, padding:'9px', background:'rgba(168,85,247,0.1)', border:'1px solid rgba(168,85,247,0.2)', borderRadius:'0.75rem', color:'rgba(168,85,247,0.5)', fontWeight:700, fontSize:'12px', cursor:'not-allowed' }}>🔒 Upgrade to Respond</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Approved tab */}
        {activeTab === 'approved' && (
          <div>
            {approvedRequests.length === 0 ? (
              <div style={{ textAlign:'center', padding:'2rem', color:'rgba(255,255,255,0.3)', fontSize:'13px' }}>
                <div style={{ fontSize:'2.5rem', marginBottom:10, opacity:0.4 }}>✅</div>
                No approved shows yet
              </div>
            ) : approvedRequests.map(req => (
              <div key={req.id} style={{ background:'rgba(34,197,94,0.06)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:'1.25rem', padding:'14px', marginBottom:10 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <div>
                    <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'14px', margin:'0 0 2px' }}>{req.artist_name}</p>
                    <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>{req.event_name} · {req.event_date}</p>
                  </div>
                  <span style={{ background:'rgba(34,197,94,0.15)', border:'1px solid rgba(34,197,94,0.3)', borderRadius:999, padding:'3px 10px', color:'#86efac', fontSize:'10px', fontWeight:700 }}>✓ APPROVED</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Open slots tab */}
        {activeTab === 'slots' && (
          <div>
            {isVenuePro ? (
              <>
                <button onClick={()=>setShowNewSlot(!showNewSlot)} style={{ width:'100%', padding:'13px', background:'linear-gradient(135deg,#fbbf24,#f59e0b)', border:'none', borderRadius:'1rem', color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', marginBottom:14, fontFamily:'Poppins,sans-serif' }}>
                  + Post Open Slot
                </button>
                {showNewSlot && (
                  <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(251,191,36,0.3)', borderRadius:'1.25rem', padding:'14px', marginBottom:14 }}>
                    <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:12 }}>
                      <input style={inputStyle} placeholder="e.g. Opening Act Wanted — Friday Night" value={newSlot.title} onChange={e=>setNewSlot({...newSlot,title:e.target.value})}/>
                      <input style={inputStyle} type="date" value={newSlot.date} onChange={e=>setNewSlot({...newSlot,date:e.target.value})}/>
                      <input style={inputStyle} placeholder="Pay (e.g. $150, door split, free)" value={newSlot.pay} onChange={e=>setNewSlot({...newSlot,pay:e.target.value})}/>
                      <textarea style={{...inputStyle, resize:'none', height:70}} placeholder="Any details about the gig..." value={newSlot.description} onChange={e=>setNewSlot({...newSlot,description:e.target.value})}/>
                    </div>
                    <button onClick={handlePostSlot} style={{ width:'100%', padding:'11px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'13px', cursor:'pointer' }}>Post Slot</button>
                  </div>
                )}
              </>
            ) : (
              <div style={{ background:'rgba(168,85,247,0.08)', border:'1px solid rgba(168,85,247,0.2)', borderRadius:'1.25rem', padding:'16px', marginBottom:14, textAlign:'center' }}>
                <p style={{ color:'white', fontWeight:700, margin:'0 0 6px' }}>🔒 Post open slots with Venue Pro</p>
                <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>Let bands apply directly to your open nights</p>
              </div>
            )}

            {openSlots.length === 0 && (
              <div style={{ textAlign:'center', padding:'1.5rem', color:'rgba(255,255,255,0.3)', fontSize:'13px' }}>
                No open slots posted yet
              </div>
            )}

            {openSlots.map(slot => (
              <div key={slot.id} style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1.25rem', padding:'14px', marginBottom:10 }}>
                <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'14px', margin:'0 0 4px' }}>{slot.title}</p>
                <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:'0 0 6px' }}>{slot.date}{slot.pay ? ` · ${slot.pay}` : ''}</p>
                {slot.description && <p style={{ color:'rgba(255,255,255,0.5)', fontSize:'12px', margin:'0 0 8px', lineHeight:1.5 }}>{slot.description}</p>}
                <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'11px', margin:0 }}>{slot.applicants?.length || 0} applicants</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
