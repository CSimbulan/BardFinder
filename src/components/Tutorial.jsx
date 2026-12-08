import React, { useState, useEffect } from 'react'

const STEPS = [
  {
    emoji: '🗺️',
    title: 'Find Live Music Tonight',
    desc: 'The map shows every venue, busker, and show happening in Toronto right now. Tap any pin to see who\'s playing.',
    tip: 'Gold pins = live tonight · Music note = busker right now',
    color: '#22d3ee',
    free: ['See every venue on the map', 'Discover buskers in real time', 'Browse tonight\'s shows', 'View venue details and tips'],
    paid: null,
  },
  {
    emoji: '📷',
    title: 'Check In & Earn Points',
    desc: 'Scan the QR code at any BardFinder venue when you arrive. Earn points, level up, unlock gear for your character.',
    tip: 'QR codes are near the entrance — keep an eye out!',
    color: '#a855f7',
    free: ['Check in via QR code (+25 pts)', 'GPS check-in when nearby (+10 pts)', 'Earn XP and level up', 'Build your show attendance history'],
    paid: ['2× points on every check-in (Supporter $2.99/mo)'],
  },
  {
    emoji: '🎭',
    title: 'Your Character',
    desc: 'You have a walking pixel character that shows up on the map. Earn points to buy gear and customize your look.',
    tip: 'Tap Edit Character on your profile to change your look',
    color: '#fbbf24',
    free: ['Create and customize your character', 'Basic gear and outfits', 'Your avatar on the live map', 'Level up by attending shows'],
    paid: ['Exclusive gear in the Store (points earned free)', 'Emotes coming soon (Supporter)'],
  },
  {
    emoji: '🎸',
    title: 'Buskers & Bands',
    desc: 'Performing on the street? Post yourself on the map. Spot a busker? Drop a pin so others can find them.',
    tip: 'Busker pins disappear automatically after a few hours',
    color: '#ec4899',
    free: ['Post yourself as a live busker', 'Spot and share buskers you find', 'Request to play at venues', 'Basic busker profile'],
    paid: ['Verified busker badge (Busker $4.99/mo)', 'Tip button so fans can pay you', 'Follower notifications when you go live'],
  },
  {
    emoji: '⚡',
    title: 'Daily Quests & Streaks',
    desc: 'Three new quests every day. Complete them for bonus XP. Keep your streak alive by going out every week.',
    tip: 'Quests reset at midnight every day',
    color: '#22c55e',
    free: ['3 daily quests with XP rewards', 'Weekly streak tracking', 'Trophy achievements', 'Leaderboard with friends'],
    paid: null,
  },
  {
    emoji: '🏛️',
    title: 'For Venues & Artists',
    desc: 'Bands can request to play at venues directly through the app. Venues get notified when bands want their stage.',
    tip: 'Venue dashboards are activated in person by the BardFinder team',
    color: '#f59e0b',
    free: ['Request to play at any venue', 'Basic band profile', 'Show up on the map when approved', 'Apply to open slots posted by venues'],
    paid: ['Fan notifications for your shows (Artist $9.99/mo)', 'Audience analytics per show', 'Venue dashboard — approve band requests ($39/mo)', 'Post open slots for bands to apply to'],
  },
  {
    emoji: '✅',
    title: 'The basics are free. Always.',
    desc: 'Finding music, checking in, your character, daily quests — all completely free. Optional upgrades exist for musicians and venues who want more tools.',
    tip: 'No credit card needed. Just download and go.',
    color: '#22c55e',
    free: ['Map, venues, shows — free', 'Check-ins and points — free', 'Character and store — free', 'Busker posting — free', 'Daily quests — free', 'Friends and social — free'],
    paid: ['Supporter $2.99/mo — 2× points + badge', 'Busker Tools $4.99/mo — tip button + followers', 'Artist Pro $9.99/mo — fan notifications + analytics', 'Venue Pro $39/mo — full dashboard + open slots'],
  },
]

export default function Tutorial({ onComplete }) {
  const [step, setStep] = useState(0)
  const [visible, setVisible] = useState(false)
  const [showPaid, setShowPaid] = useState(false)

  useEffect(() => { setTimeout(() => setVisible(true), 100) }, [])
  useEffect(() => { setShowPaid(false) }, [step]) // reset on step change

  const current = STEPS[step]
  const isLast  = step === STEPS.length - 1

  const handleNext = () => {
    if (isLast) { setVisible(false); setTimeout(onComplete, 300) }
    else setStep(s => s+1)
  }

  return (
    <div style={{ position:'fixed', inset:0, zIndex:9998, display:'flex', alignItems:'flex-end', justifyContent:'center', opacity:visible?1:0, transition:'opacity 0.3s' }}>
      <div style={{ position:'absolute', inset:0, background:'rgba(5,5,20,0.88)', backdropFilter:'blur(8px)' }}/>

      <div style={{
        position:'relative', zIndex:1,
        background:'rgba(10,10,30,0.98)',
        border:`1px solid ${current.color}40`,
        borderRadius:'2rem 2rem 0 0',
        padding:'1.75rem 1.5rem 3rem',
        width:'100%', maxWidth:480,
        boxShadow:`0 -8px 60px rgba(0,0,0,0.8), 0 0 40px ${current.color}10`,
        maxHeight:'85vh', overflowY:'auto',
      }}>
        {/* Handle */}
        <div style={{ width:40, height:4, borderRadius:999, background:'rgba(255,255,255,0.15)', margin:'0 auto 20px' }}/>

        {/* Top glow */}
        <div style={{ position:'absolute', top:0, left:'20%', right:'20%', height:2, background:`linear-gradient(90deg,transparent,${current.color},transparent)`, borderRadius:999 }}/>

        {/* Step dots */}
        <div style={{ display:'flex', justifyContent:'center', gap:6, marginBottom:20 }}>
          {STEPS.map((_,i) => (
            <div key={i} onClick={() => setStep(i)} style={{ width:i===step?20:6, height:6, borderRadius:999, background:i<=step?current.color:'rgba(255,255,255,0.15)', transition:'all 0.3s', cursor:'pointer', boxShadow:i===step?`0 0 8px ${current.color}`:'none' }}/>
          ))}
        </div>

        {/* Emoji + Title */}
        <div style={{ textAlign:'center', marginBottom:16 }}>
          <div style={{ width:72, height:72, borderRadius:'50%', margin:'0 auto 14px', background:`linear-gradient(135deg,${current.color}30,${current.color}10)`, border:`2px solid ${current.color}50`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'2.2rem', boxShadow:`0 0 30px ${current.color}25` }}>
            {current.emoji}
          </div>
          <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.3rem', margin:'0 0 8px', lineHeight:1.2 }}>{current.title}</h2>
          <p style={{ color:'rgba(255,255,255,0.6)', fontSize:'13px', lineHeight:1.7, margin:'0 0 12px' }}>{current.desc}</p>
          <div style={{ background:`${current.color}10`, border:`1px solid ${current.color}25`, borderRadius:'0.875rem', padding:'8px 12px', marginBottom:16 }}>
            <p style={{ color:`${current.color}cc`, fontSize:'12px', margin:0, fontWeight:600 }}>💡 {current.tip}</p>
          </div>
        </div>

        {/* Free vs Paid */}
        <div style={{ marginBottom:20 }}>
          {/* Free features */}
          <div style={{ background:'rgba(34,197,94,0.06)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:'1rem', padding:'12px 14px', marginBottom:8 }}>
            <p style={{ color:'#86efac', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:'0 0 8px' }}>✓ FREE FOR EVERYONE</p>
            {current.free.map((item,i) => (
              <div key={i} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                <span style={{ color:'#86efac', fontSize:'12px', flexShrink:0 }}>✓</span>
                <span style={{ color:'rgba(255,255,255,0.65)', fontSize:'12px' }}>{item}</span>
              </div>
            ))}
          </div>

          {/* Paid features */}
          {current.paid && (
            <div style={{ background:'rgba(168,85,247,0.06)', border:'1px solid rgba(168,85,247,0.2)', borderRadius:'1rem', padding:'12px 14px' }}>
              <p style={{ color:'#d8b4fe', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:'0 0 8px' }}>🔒 OPTIONAL UPGRADES</p>
              {current.paid.map((item,i) => (
                <div key={i} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                  <span style={{ color:'#d8b4fe', fontSize:'12px', flexShrink:0 }}>⭐</span>
                  <span style={{ color:'rgba(255,255,255,0.5)', fontSize:'12px' }}>{item}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Buttons */}
        <div style={{ display:'flex', gap:10 }}>
          <button onClick={() => { setVisible(false); setTimeout(onComplete, 300) }} style={{ flex:1, padding:'13px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:999, color:'rgba(255,255,255,0.5)', fontWeight:700, fontSize:'14px', cursor:'pointer' }}>
            Skip
          </button>
          <button onClick={handleNext} style={{ flex:2, padding:'13px', background:`linear-gradient(135deg,${current.color},${current.color}99)`, border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', fontFamily:'Poppins,sans-serif', boxShadow:`0 6px 20px ${current.color}35` }}>
            {isLast ? '🎵 Let\'s Go!' : 'Next →'}
          </button>
        </div>
        <p style={{ color:'rgba(255,255,255,0.2)', fontSize:'11px', textAlign:'center', marginTop:10 }}>
          {step+1} of {STEPS.length}
        </p>
      </div>
    </div>
  )
}
