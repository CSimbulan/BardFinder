import React, { useState } from 'react'
import { TORONTO_VENUES } from '../data/mockData'
import { useAuth } from '../lib/AuthContext'
import { db } from '../lib/firebase'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'

const GENRES = ['jazz','blues','folk','rock','pop','indie','classical','hip_hop','electronic','reggae','country','r&b','latin','afrobeats','experimental','other']

const VENUE_EXCLUSION_RADIUS_M = 20 // metres — tight enough to mean "inside"

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const dLat = (lat2-lat1)*Math.PI/180
  const dLon = (lon2-lon1)*Math.PI/180
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a))
}

function isInsideVenue(location, venues) {
  if (!location) return null
  const [lat, lng] = location
  for (const v of venues) {
    if (!v.lat || !v.lng) continue
    const dist = getDistance(lat, lng, v.lat, v.lng)
    if (dist < VENUE_EXCLUSION_RADIUS_M) return v
  }
  return null
}

export default function BuskerPost({ userLocation, onClose, onPosted }) {
  const { user, profile } = useAuth()
  const [step, setStep] = useState(0) // 0=type, 1=details, 2=posted
  const [type, setType] = useState('performing') // performing | spotted
  const [form, setForm] = useState({
    name: profile?.username || '',
    genre: 'jazz',
    description: '',
    tip_link: '',
    duration: 2, // hours until pin expires
  })
  const [posting, setPosting] = useState(false)

  const handlePost = async () => {
    if (!userLocation) return
    // Block busker post if inside a registered venue (20m radius)
    const insideVenue = isInsideVenue(userLocation, TORONTO_VENUES)
    if (insideVenue && type === 'performing') {
      alert('You\'re inside ' + insideVenue.name + '! Check in as a venue attendee instead.')
      return
    }
    setPosting(true)
    try {
      const expiresAt = new Date(Date.now() + form.duration * 60 * 60 * 1000)
      await addDoc(collection(db, 'buskers'), {
        type,
        name:        type === 'performing' ? form.name : 'Spotted Busker',
        genre:       form.genre,
        description: form.description,
        tip_link:    form.tip_link || null,
        lat:         userLocation[0],
        lng:         userLocation[1],
        posted_by:   user?.uid || 'anonymous',
        posted_at:   serverTimestamp(),
        expires_at:  expiresAt,
        active:      true,
        sightings:   type === 'spotted' ? 1 : 0,
        verified:    false,
      })
      setStep(2)
      setTimeout(() => { onPosted?.(); onClose?.() }, 2500)
    } catch(e) { console.error(e) }
    setPosting(false)
  }

  const genreColor = {
    jazz:'#f59e0b', blues:'#3b82f6', folk:'#84cc16', rock:'#ef4444',
    pop:'#ec4899', indie:'#22d3ee', classical:'#e879f9', hip_hop:'#f97316',
    electronic:'#a855f7', reggae:'#22c55e',
  }[form.genre] || '#22d3ee'

  return (
    <div style={{
      position:'fixed', inset:0, zIndex:9000,
      background:'rgba(5,5,20,0.92)',
      backdropFilter:'blur(12px)',
      display:'flex', alignItems:'flex-end', justifyContent:'center',
    }} onClick={onClose}>
      <div style={{
        background:'rgba(10,10,30,0.98)',
        border:'1px solid rgba(34,211,238,0.2)',
        borderRadius:'2rem 2rem 0 0',
        padding:'1.5rem 1.5rem 3rem',
        width:'100%', maxWidth:480,
        boxShadow:'0 -8px 60px rgba(0,0,0,0.8)',
      }} onClick={e => e.stopPropagation()}>

        <div style={{ width:40, height:4, borderRadius:999, background:'rgba(255,255,255,0.15)', margin:'0 auto 20px' }} />

        {/* Step 0: Type */}
        {step === 0 && (
          <>
            <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.3rem', margin:'0 0 6px', textAlign:'center' }}>
              🎵 Live Music Nearby
            </h2>
            <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'13px', textAlign:'center', margin:'0 0 24px' }}>
              What are you doing?
            </p>
            <div style={{ display:'flex', flexDirection:'column', gap:12, marginBottom:16 }}>
              {[
                { type:'performing', emoji:'🎸', title:"I'm Performing", desc:"Post yourself on the map — let people find you" },
                { type:'spotted',    emoji:'👀', title:"I Spotted a Busker", desc:"Drop a pin so others can find them too" },
              ].map(opt => (
                <button key={opt.type} onClick={() => { setType(opt.type); setStep(1) }} style={{
                  display:'flex', alignItems:'center', gap:14,
                  padding:'16px', background:'rgba(255,255,255,0.04)',
                  border:'1px solid rgba(255,255,255,0.1)', borderRadius:'1.25rem',
                  cursor:'pointer', textAlign:'left', transition:'all 0.2s',
                }}>
                  <div style={{ width:48, height:48, borderRadius:'50%', background:'rgba(34,211,238,0.1)', border:'1px solid rgba(34,211,238,0.2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.5rem', flexShrink:0 }}>
                    {opt.emoji}
                  </div>
                  <div>
                    <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', margin:'0 0 3px', fontSize:'14px' }}>{opt.title}</p>
                    <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>{opt.desc}</p>
                  </div>
                </button>
              ))}
            </div>
            <button onClick={onClose} style={{ width:'100%', padding:'12px', background:'transparent', border:'none', color:'rgba(255,255,255,0.3)', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>
              Cancel
            </button>
          </>
        )}

        {/* Step 1: Details */}
        {step === 1 && (
          <>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:20 }}>
              <button onClick={() => setStep(0)} style={{ background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:999, padding:'5px 12px', color:'rgba(255,255,255,0.5)', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>← Back</button>
              <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.1rem', margin:0 }}>
                {type === 'performing' ? '🎸 Your Performance' : '👀 Spotted Busker'}
              </h2>
            </div>

            <div style={{ display:'flex', flexDirection:'column', gap:12, marginBottom:20 }}>

              {type === 'performing' && (
                <div>
                  <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>YOUR NAME / STAGE NAME</p>
                  <input value={form.name} onChange={e => setForm({...form, name:e.target.value})} placeholder="e.g. Maria Santos, The Jazz Trio..." style={{ width:'100%', padding:'11px 14px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'0.875rem', color:'white', fontSize:'14px', outline:'none', colorScheme:'dark', boxSizing:'border-box' }} />
                </div>
              )}

              <div>
                <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 8px' }}>GENRE</p>
                <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                  {GENRES.map(g => (
                    <button key={g} onClick={() => setForm({...form, genre:g})} style={{ padding:'5px 12px', borderRadius:999, fontSize:'12px', fontWeight:700, border:'1px solid', cursor:'pointer', textTransform:'capitalize', background: form.genre===g ? `${genreColor}20` : 'rgba(255,255,255,0.04)', color: form.genre===g ? genreColor : 'rgba(255,255,255,0.45)', borderColor: form.genre===g ? genreColor : 'rgba(255,255,255,0.1)' }}>
                      {g.replace('_',' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>QUICK DESCRIPTION (optional)</p>
                <input value={form.description} onChange={e => setForm({...form, description:e.target.value})} placeholder="e.g. Playing originals + Bossa Nova covers" maxLength={60} style={{ width:'100%', padding:'11px 14px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'0.875rem', color:'white', fontSize:'14px', outline:'none', colorScheme:'dark', boxSizing:'border-box' }} />
              </div>

              {type === 'performing' && (
                <div>
                  <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>E-TRANSFER / TIP LINK (optional)</p>
                  <input value={form.tip_link} onChange={e => setForm({...form, tip_link:e.target.value})} placeholder="e.g. your e-transfer email or PayPal link" style={{ width:'100%', padding:'11px 14px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'0.875rem', color:'white', fontSize:'14px', outline:'none', colorScheme:'dark', boxSizing:'border-box' }} />
                </div>
              )}

              <div>
                <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 8px' }}>PIN LASTS FOR</p>
                <div style={{ display:'flex', gap:8 }}>
                  {[1,2,4].map(h => (
                    <button key={h} onClick={() => setForm({...form, duration:h})} style={{ flex:1, padding:'9px', borderRadius:'0.875rem', fontWeight:700, fontSize:'13px', border:'1px solid', cursor:'pointer', background: form.duration===h ? 'rgba(34,211,238,0.15)' : 'rgba(255,255,255,0.04)', color: form.duration===h ? '#22d3ee' : 'rgba(255,255,255,0.45)', borderColor: form.duration===h ? '#22d3ee' : 'rgba(255,255,255,0.1)' }}>
                      {h}hr
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handlePost}
              disabled={posting || (type==='performing' && !form.name.trim())}
              style={{ width:'100%', padding:'14px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:'1rem', color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', fontFamily:'Poppins,sans-serif', boxShadow:'0 8px 24px rgba(34,211,238,0.3)', opacity: posting ? 0.7 : 1 }}
            >
              {posting ? 'Posting...' : type==='performing' ? '🎵 Go Live on the Map' : '📍 Drop the Pin'}
            </button>
          </>
        )}

        {/* Step 2: Success */}
        {step === 2 && (
          <div style={{ textAlign:'center', padding:'1rem 0' }}>
            <div style={{ fontSize:'4rem', marginBottom:16, animation:'pop-in 0.4s cubic-bezier(0.22,1,0.36,1)' }}>🎵</div>
            <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.4rem', margin:'0 0 8px' }}>
              {type === 'performing' ? "You're Live!" : 'Pin Dropped!'}
            </h2>
            <p style={{ color:'rgba(255,255,255,0.45)', fontSize:'13px', lineHeight:1.6 }}>
              {type === 'performing'
                ? 'You\'re now on the map. People nearby can see you performing!'
                : 'Thanks for spotting! Others can now find this busker.'}
            </p>
            <style>{`@keyframes pop-in { from{transform:scale(0);opacity:0} to{transform:scale(1);opacity:1} }`}</style>
          </div>
        )}
      </div>
    </div>
  )
}
