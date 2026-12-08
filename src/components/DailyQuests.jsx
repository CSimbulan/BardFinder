import React, { useState, useEffect } from 'react'
import { useAuth } from '../lib/AuthContext'
import { soundXP, soundTrophy } from '../lib/sounds'

const ALL_QUESTS = [
  { id:'checkin_tonight',   icon:'📍', title:'Check In Tonight',      desc:'Check in at any venue tonight',           xp:50,  type:'checkin' },
  { id:'rsvp_two',          icon:'📅', title:'RSVP to 2 Shows',       desc:'Save two upcoming shows to your calendar', xp:30,  type:'rsvp' },
  { id:'spot_busker',       icon:'🎸', title:'Spot a Busker',          desc:'Drop a pin on a live street musician',     xp:40,  type:'busker' },
  { id:'write_tip',         icon:'💬', title:'Leave a Venue Tip',      desc:'Share a tip at any venue',                xp:20,  type:'tip' },
  { id:'discover_genre',    icon:'🎵', title:'Explore a New Genre',    desc:'Tap a show in a genre you haven\'t tried', xp:25,  type:'discover' },
  { id:'share_show',        icon:'📤', title:'Tell a Friend',          desc:'Share a show link with someone',           xp:15,  type:'share' },
  { id:'visit_new_venue',   icon:'🗺️', title:'New Venue',             desc:'Check in at a venue you\'ve never visited',xp:60,  type:'checkin' },
  { id:'checkin_3_days',    icon:'🔥', title:'3-Day Streak',           desc:'Check in 3 days in a row',                xp:100, type:'streak' },
  { id:'add_genre',         icon:'🎤', title:'Update Your Profile',    desc:'Add a genre to your favourites',           xp:10,  type:'profile' },
]

function getDailyQuests() {
  const today = new Date().toDateString()
  const stored = localStorage.getItem('bardfinder_quests')
  if (stored) {
    const parsed = JSON.parse(stored)
    if (parsed.date === today) return parsed
  }
  // Pick 3 random quests for today
  const shuffled = [...ALL_QUESTS].sort(() => Math.random() - 0.5).slice(0, 3)
  const quests = { date: today, quests: shuffled, completed: [] }
  localStorage.setItem('bardfinder_quests', JSON.stringify(quests))
  return quests
}

// Call this from anywhere to complete a quest by type
export function completeQuestByType(type) {
  const data = getDailyQuests()
  const quest = data.quests.find(q => q.type === type && !data.completed.includes(q.id))
  if (!quest) return null
  data.completed.push(quest.id)
  localStorage.setItem('bardfinder_quests', JSON.stringify(data))
  return quest // return quest so caller can show XP earned
}

export default function DailyQuests() {
  const { profile, updateProfile } = useAuth()
  const [questData, setQuestData] = useState(null)
  const [justCompleted, setJustCompleted] = useState(null)

  useEffect(() => {
    setQuestData(getDailyQuests())
  }, [])

  if (!questData) return null

  const { quests, completed } = questData
  const allDone = quests.every(q => completed.includes(q.id))

  const handleComplete = async (quest) => {
    if (completed.includes(quest.id)) return
    const data = getDailyQuests()
    data.completed.push(quest.id)
    localStorage.setItem('bardfinder_quests', JSON.stringify(data))
    setQuestData({ ...data })
    setJustCompleted(quest.id)
    soundXP()
    if (allDone) soundTrophy()
    await updateProfile({ points: (profile?.points || 0) + quest.xp })
    setTimeout(() => setJustCompleted(null), 2000)
  }

  const msUntilReset = () => {
    const now = new Date()
    const midnight = new Date(now)
    midnight.setHours(24,0,0,0)
    const diff = midnight - now
    const h = Math.floor(diff / 3600000)
    const m = Math.floor((diff % 3600000) / 60000)
    return `${h}h ${m}m`
  }

  return (
    <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(251,191,36,0.2)', borderRadius:'1.25rem', padding:'1.25rem', marginBottom:14 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <span style={{ fontSize:'1.2rem' }}>⚡</span>
          <h3 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', margin:0, fontSize:'1rem' }}>Daily Quests</h3>
        </div>
        <div style={{ background:'rgba(251,191,36,0.1)', border:'1px solid rgba(251,191,36,0.2)', borderRadius:999, padding:'3px 10px' }}>
          <span style={{ color:'#fbbf24', fontSize:'10px', fontWeight:700 }}>Resets in {msUntilReset()}</span>
        </div>
      </div>

      {allDone ? (
        <div style={{ textAlign:'center', padding:'1rem' }}>
          <div style={{ fontSize:'2rem', marginBottom:8 }}>🎉</div>
          <p style={{ color:'#fbbf24', fontWeight:800, margin:'0 0 4px', fontFamily:'Poppins,sans-serif' }}>All done for today!</p>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>Come back tomorrow for new quests</p>
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {quests.map(q => {
            const done = completed.includes(q.id)
            const isJust = justCompleted === q.id
            return (
              <div key={q.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 12px', background: done ? 'rgba(34,197,94,0.08)' : 'rgba(255,255,255,0.03)', border:`1px solid ${done ? 'rgba(34,197,94,0.3)' : 'rgba(255,255,255,0.06)'}`, borderRadius:'0.875rem', transition:'all 0.3s' }}>
                <div style={{ width:40, height:40, borderRadius:'10px', background: done ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.05)', border:`1px solid ${done ? 'rgba(34,197,94,0.4)' : 'rgba(255,255,255,0.08)'}`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.1rem', flexShrink:0 }}>
                  {done ? '✓' : q.icon}
                </div>
                <div style={{ flex:1 }}>
                  <p style={{ color: done ? '#86efac' : 'white', fontWeight:700, margin:'0 0 2px', fontSize:'13px', textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.7 : 1 }}>{q.title}</p>
                  <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'11px', margin:0 }}>{q.desc}</p>
                </div>
                <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:4 }}>
                  <span style={{ color:'#fbbf24', fontWeight:800, fontSize:'12px' }}>+{q.xp} XP</span>
                  {!done && (
                    <button onClick={() => handleComplete(q)} style={{ background:'linear-gradient(135deg,#fbbf24,#f59e0b)', border:'none', borderRadius:999, padding:'3px 10px', color:'white', fontWeight:700, fontSize:'10px', cursor:'pointer' }}>
                      {isJust ? '✓ Done!' : 'Complete'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
