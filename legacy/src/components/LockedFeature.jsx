import React, { useState } from 'react'
import { Lock, ChevronUp } from 'lucide-react'

const TIERS = {
  supporter: {
    emoji: '🎵',
    title: 'Supporter',
    price: '$2.99/mo',
    tagline: 'For fans who love live music',
    color: '#22d3ee',
    whereMoneyGoes: [
      { icon:'🗺️', text:'Keeps the map free for every user — always' },
      { icon:'🎸', text:'Funds verified badges for buskers who can\'t afford it' },
      { icon:'🏙️', text:'Helps us onboard more Toronto venues' },
      { icon:'❤️', text:'Directly supports Toronto\'s independent music scene' },
    ],
    perks: [
      '🏷️ Supporter badge on your profile',
      '⭐ 2× points on every check-in',
      '👀 See who else is going before you RSVP',
      '🔔 Early access to new features',
    ],
  },
  busker: {
    emoji: '🎸',
    title: 'Busker Tools',
    price: '$4.99/mo',
    tagline: 'For street musicians building a following',
    color: '#fbbf24',
    whereMoneyGoes: [
      { icon:'🔔', text:'Powers push notifications to your followers' },
      { icon:'💰', text:'Covers Stripe payment processing for your tip button' },
      { icon:'📊', text:'Funds the analytics infrastructure for your stats' },
      { icon:'🤝', text:'Connects you with venue booking opportunities' },
    ],
    perks: [
      '✅ Verified Busker badge on the map',
      '🔔 Followers notified when you go live',
      '💰 Integrated tip button (Stripe)',
      '📊 Performance stats and history',
      '🎤 Apply for venue opening act slots',
    ],
  },
  artist: {
    emoji: '🎤',
    title: 'Artist Pro',
    price: '$9.99/mo',
    tagline: 'For bands and indie artists growing a fanbase',
    color: '#ec4899',
    whereMoneyGoes: [
      { icon:'🔔', text:'Fan notification delivery when you post a show' },
      { icon:'📊', text:'Audience analytics — who came, where from, when' },
      { icon:'🎯', text:'Priority placement on Discover for your shows' },
      { icon:'🤝', text:'Venue connection board for booking opportunities' },
    ],
    perks: [
      '🎤 Band profile page with bio and links',
      '🔔 Fan notifications when you post a show',
      '📊 Audience analytics per show',
      '⭐ Priority on Discover page',
      '🎯 Apply for venue bookings',
      '📋 Shareable band profile link',
    ],
  },
  venue: {
    emoji: '🏛️',
    title: 'Venue Pro',
    price: '$39/mo',
    tagline: 'For venues that want to fill seats',
    color: '#a855f7',
    whereMoneyGoes: [
      { icon:'📊', text:'Analytics infrastructure tracking every check-in' },
      { icon:'🔔', text:'Push notification delivery to past visitors' },
      { icon:'🗺️', text:'Priority placement on the map and Discover page' },
      { icon:'🛠️', text:'Dedicated support and faster feature requests' },
    ],
    perks: [
      '📊 Real-time check-in analytics',
      '🔔 Push notifications to past visitors',
      '🍺 Post drink deals to checked-in users',
      '⭐ Verified badge + priority placement',
      '🎤 Post opening act opportunities',
      '📈 Monthly audience insights report',
    ],
  },
}

function TierExpanded({ tier, onUpgrade, onClose }) {
  const data = TIERS[tier]
  return (
    <div style={{ background:`linear-gradient(145deg,${data.color}10,rgba(8,8,24,0.98))`, border:`1px solid ${data.color}40`, borderRadius:'1.25rem', padding:'16px', marginTop:10, animation:'expand-in 0.2s cubic-bezier(0.22,1,0.36,1)' }}>
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:14 }}>
        <div style={{ width:44, height:44, borderRadius:'50%', background:`${data.color}20`, border:`1px solid ${data.color}40`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.4rem', flexShrink:0 }}>{data.emoji}</div>
        <div style={{ flex:1 }}>
          <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', margin:0, fontSize:'15px' }}>{data.title}</p>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>{data.tagline}</p>
        </div>
        <span style={{ background:`linear-gradient(135deg,${data.color},${data.color}88)`, borderRadius:999, padding:'4px 12px', fontWeight:800, color:'white', fontSize:'12px', fontFamily:'Poppins,sans-serif', flexShrink:0 }}>{data.price}</span>
      </div>

      <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:'0 0 8px' }}>WHAT YOU GET</p>
      <div style={{ display:'flex', flexDirection:'column', gap:5, marginBottom:14 }}>
        {data.perks.map((p,i) => (
          <div key={i} style={{ display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ fontSize:'0.9rem', flexShrink:0 }}>{p.split(' ')[0]}</span>
            <span style={{ color:'rgba(255,255,255,0.65)', fontSize:'12px' }}>{p.split(' ').slice(1).join(' ')}</span>
          </div>
        ))}
      </div>

      <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:'0 0 8px' }}>WHERE YOUR MONEY GOES</p>
      <div style={{ display:'flex', flexDirection:'column', gap:6, marginBottom:16 }}>
        {data.whereMoneyGoes.map((m,i) => (
          <div key={i} style={{ display:'flex', alignItems:'flex-start', gap:8, padding:'8px 10px', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:'0.75rem' }}>
            <span style={{ fontSize:'0.9rem', flexShrink:0 }}>{m.icon}</span>
            <span style={{ color:'rgba(255,255,255,0.55)', fontSize:'12px', lineHeight:1.5 }}>{m.text}</span>
          </div>
        ))}
      </div>

      <button onClick={() => onUpgrade(tier)} style={{ width:'100%', padding:'13px', background:`linear-gradient(135deg,${data.color},${data.color}88)`, border:'none', borderRadius:'1rem', color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', fontFamily:'Poppins,sans-serif', boxShadow:`0 6px 20px ${data.color}35`, marginBottom:8 }}>
        Unlock {data.title} — {data.price}
      </button>
      <button onClick={onClose} style={{ width:'100%', padding:'9px', background:'transparent', border:'none', color:'rgba(255,255,255,0.25)', fontWeight:600, fontSize:'12px', cursor:'pointer' }}>Maybe later</button>

      <style>{`@keyframes expand-in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  )
}

export function LockedFeaturesBar({ onUnlock }) {
  const [expanded, setExpanded] = useState(null)
  const toggle = (id) => setExpanded(prev => prev === id ? null : id)

  return (
    <div style={{ background:'rgba(8,8,24,0.95)', borderTop:'1px solid rgba(255,255,255,0.06)', padding:'14px 1rem 1.5rem' }}>
      {/* Free banner */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
        <div style={{ display:'flex', alignItems:'center', gap:6 }}>
          <Lock size={11} color="rgba(255,255,255,0.3)"/>
          <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:0 }}>OPTIONAL UPGRADES</p>
        </div>
        <div style={{ background:'rgba(34,197,94,0.15)', border:'1px solid rgba(34,197,94,0.3)', borderRadius:999, padding:'3px 10px', display:'flex', alignItems:'center', gap:4 }}>
          <span style={{ color:'#86efac', fontSize:'10px', fontWeight:700 }}>✓ The basics are free for everyone</span>
        </div>
      </div>

      {/* 2×2 grid for 4 tiers */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
        {Object.entries(TIERS).map(([id, t]) => {
          const isOpen = expanded === id
          return (
            <button key={id} onClick={() => toggle(id)} style={{ background:isOpen?`${t.color}15`:`${t.color}08`, border:`1px solid ${isOpen?t.color+'60':t.color+'25'}`, borderRadius:'1rem', padding:'12px', cursor:'pointer', textAlign:'left', transition:'all 0.2s', position:'relative', boxShadow:isOpen?`0 0 20px ${t.color}20`:'none' }}>
              <div style={{ position:'absolute', top:8, right:8, width:18, height:18, borderRadius:'50%', background:`${t.color}20`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                {isOpen ? <ChevronUp size={10} color={t.color}/> : <Lock size={9} color={t.color}/>}
              </div>
              <div style={{ fontSize:'1.2rem', marginBottom:4 }}>{t.emoji}</div>
              <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'12px', margin:'0 0 4px' }}>{t.title}</p>
              <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', margin:'0 0 8px', lineHeight:1.3 }}>{t.tagline}</p>
              <div style={{ background:`linear-gradient(135deg,${t.color},${t.color}88)`, borderRadius:999, padding:'3px 8px', display:'inline-block' }}>
                <span style={{ color:'white', fontWeight:800, fontSize:'10px' }}>{t.price}</span>
              </div>
            </button>
          )
        })}
      </div>

      {expanded && (
        <TierExpanded
          tier={expanded}
          onUpgrade={(tier) => { onUnlock?.(tier); setExpanded(null) }}
          onClose={() => setExpanded(null)}
        />
      )}
    </div>
  )
}

export default function UpgradeModal({ tier, onClose }) {
  const data = TIERS[tier] || TIERS.supporter
  return (
    <div style={{ position:'fixed', inset:0, zIndex:9999, background:'rgba(5,5,20,0.92)', backdropFilter:'blur(12px)', display:'flex', alignItems:'flex-end', justifyContent:'center' }} onClick={onClose}>
      <div style={{ background:'rgba(10,10,30,0.98)', border:`1px solid ${data.color}40`, borderRadius:'2rem 2rem 0 0', padding:'1.75rem 1.5rem 3rem', width:'100%', maxWidth:480, position:'relative', boxShadow:`0 -8px 60px rgba(0,0,0,0.8)` }} onClick={e=>e.stopPropagation()}>
        <div style={{ width:40, height:4, borderRadius:999, background:'rgba(255,255,255,0.15)', margin:'0 auto 20px' }}/>
        <div style={{ position:'absolute', top:0, left:'20%', right:'20%', height:2, background:`linear-gradient(90deg,transparent,${data.color},transparent)`, borderRadius:999 }}/>
        <div style={{ textAlign:'center', marginBottom:20 }}>
          <div style={{ fontSize:'2.5rem', marginBottom:8 }}>{data.emoji}</div>
          <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.3rem', margin:'0 0 4px' }}>{data.title}</h2>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'13px', margin:0 }}>{data.tagline}</p>
        </div>
        <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:'0 0 8px' }}>WHAT YOU GET</p>
        <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:16 }}>
          {data.perks.map((p,i) => (
            <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 14px', background:`${data.color}08`, border:`1px solid ${data.color}18`, borderRadius:'0.875rem' }}>
              <span style={{ fontSize:'1rem', flexShrink:0 }}>{p.split(' ')[0]}</span>
              <span style={{ color:'rgba(255,255,255,0.75)', fontSize:'13px' }}>{p.split(' ').slice(1).join(' ')}</span>
            </div>
          ))}
        </div>
        <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:'0 0 8px' }}>WHERE YOUR MONEY GOES</p>
        <div style={{ display:'flex', flexDirection:'column', gap:6, marginBottom:20 }}>
          {data.whereMoneyGoes.map((m,i) => (
            <div key={i} style={{ display:'flex', gap:8, padding:'8px 10px', background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:'0.75rem' }}>
              <span style={{ flexShrink:0 }}>{m.icon}</span>
              <span style={{ color:'rgba(255,255,255,0.5)', fontSize:'12px', lineHeight:1.5 }}>{m.text}</span>
            </div>
          ))}
        </div>
        <button style={{ width:'100%', padding:'15px', background:`linear-gradient(135deg,${data.color},${data.color}88)`, border:'none', borderRadius:'1rem', color:'white', fontWeight:900, fontSize:'1rem', cursor:'pointer', fontFamily:'Poppins,sans-serif', boxShadow:`0 8px 24px ${data.color}40`, marginBottom:10 }}>
          Unlock for {data.price}
        </button>
        <button onClick={onClose} style={{ width:'100%', padding:'12px', background:'transparent', border:'none', color:'rgba(255,255,255,0.3)', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>Maybe later</button>
      </div>
    </div>
  )
}
