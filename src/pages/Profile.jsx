import React, { useState, useEffect } from 'react'
import { useAuth } from '../lib/AuthContext'
import { useNavigate } from 'react-router-dom'
import { Edit3, Save, Music, ShoppingBag } from 'lucide-react'
import CityAvatar from '../components/CityAvatar'
import DailyQuests from '../components/DailyQuests'
import { StreakBadge, recordWeeklyCheckIn } from '../components/StreakSystem'
import UpgradeModal, { LockedFeaturesBar } from '../components/LockedFeature'

const GENRES = ['rock','pop','jazz','blues','country','electronic','hip_hop','reggae',
  'folk','classical','indie','punk','metal','r&b','alternative','indie_rock',
  'dream_pop','shoegaze','ambient','house','techno','lo_fi','afrobeats','soul','funk','trap']

const ALL_ACHIEVEMENTS = [
  { type:'first_show', title:'First Gig',    req:1,  icon:'🎵', color:'#22d3ee' },
  { type:'encore',     title:'Encore!',      req:3,  icon:'🔥', color:'#f59e0b' },
  { type:'headliner',  title:'Headliner',    req:5,  icon:'🎤', color:'#a855f7' },
  { type:'superfan',   title:'Superfan',     req:10, icon:'⭐', color:'#fbbf24' },
  { type:'local',      title:'Local Legend', req:25, icon:'🏆', color:'#ec4899' },
  { type:'maven',      title:'Music Maven',  req:50, icon:'👑', color:'#22c55e' },
]

export default function ProfilePage() {
  const { profile, updateProfile } = useAuth()
  const navigate = useNavigate()
  const [editing, setEditing]     = useState(false)
  const [form, setForm]           = useState({ username:'', favorite_genres:[] })
  const [saving, setSaving]       = useState(false)
  const [activeTab, setActiveTab] = useState('info')
  const [upgradeTier, setUpgradeTier] = useState(null)
  const [addingMoney, setAddingMoney] = useState(false)
  const [toast, setToast]         = useState(null)

  useEffect(() => {
    if (!editing) setForm({ username: profile?.username||'', favorite_genres:[...(profile?.favorite_genres||[])] })
  }, [profile?.username, profile?.favorite_genres, editing])

  const showToast = (msg) => { setToast(msg); setTimeout(()=>setToast(null),3000) }
  const startEditing = () => { setForm({ username:profile?.username||'', favorite_genres:[...(profile?.favorite_genres||[])] }); setEditing(true) }
  const handleSave = async () => { setSaving(true); await updateProfile(form); setSaving(false); setEditing(false) }
  const handleCancel = () => { setEditing(false) }
  const toggleGenre = (g) => setForm(p => ({ ...p, favorite_genres: p.favorite_genres.includes(g) ? p.favorite_genres.filter(x=>x!==g) : [...p.favorite_genres,g] }))

  const giveUnlimitedMoney = async () => {
    setAddingMoney(true)
    await updateProfile({ points:999999, coins:999 })
    setAddingMoney(false)
    showToast('💰 999,999 pts + 999 coins added!')
  }

  const equipped = profile?.equipped_items || {}
  const events   = profile?.total_events_attended || 0
  const level    = Math.floor(events/5)+1
  const progress = (events%5)/5*100
  const points   = profile?.points  || 0
  const coins    = profile?.coins   || 0
  const earnedAchievements = ALL_ACHIEVEMENTS.filter(a => events >= a.req)

  return (
    <div className="page-enter" style={{ paddingBottom:'6rem', maxWidth:700, margin:'0 auto' }}>
      {toast && <div className="toast" style={{ background:'linear-gradient(135deg,#22c55e,#16a34a)', color:'white' }}>{toast}</div>}
      {upgradeTier && <UpgradeModal tier={upgradeTier} onClose={() => setUpgradeTier(null)} />}

      {/* City avatar card */}
      <div style={{ padding:'1rem 1rem 0' }}>
        <div style={{ position:'relative', marginBottom:14 }}>
          <CityAvatar
            character={profile?.character || {}}
            equippedItems={equipped}
            username={profile?.username || ''}
            level={level}
            size={150}
            showName={true}
            fps={8}
          />
          {/* Level badge */}
          <div style={{ position:'absolute', top:12, left:12, zIndex:20, background:'linear-gradient(135deg,#fbbf24,#f59e0b)', borderRadius:999, padding:'5px 14px', fontWeight:900, fontSize:'13px', color:'white', boxShadow:'0 4px 14px rgba(251,191,36,0.45)', fontFamily:'Poppins,sans-serif' }}>
            Lvl {level}
          </div>
          {/* Edit Character button */}
          <button
            onClick={() => navigate('/edit-character')}
            style={{ position:'absolute', top:12, right:12, zIndex:20, background:'rgba(8,8,28,0.9)', border:'1px solid rgba(34,211,238,0.6)', borderRadius:999, padding:'8px 16px', color:'#22d3ee', fontWeight:700, fontSize:'12px', cursor:'pointer', backdropFilter:'blur(8px)', display:'flex', alignItems:'center', gap:6 }}
          >
            ✏️ Edit Character
          </button>
        </div>

        {/* Stats */}
        <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(34,211,238,0.18)', borderRadius:'1.25rem', padding:'14px 16px', marginBottom:14 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              {editing ? (
                <input value={form.username} onChange={e=>setForm({...form,username:e.target.value})} style={{ fontSize:'1.1rem', fontWeight:800, border:'2px solid #22d3ee', borderRadius:8, padding:'3px 10px', fontFamily:'Poppins,sans-serif', background:'rgba(255,255,255,0.08)', color:'white', outline:'none' }}/>
              ) : (
                <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, fontSize:'1.2rem', color:'white', margin:0 }}>{profile?.username||'Music Explorer'}</h2>
              )}
              <button onClick={editing?handleSave:startEditing} style={{ background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:'50%', width:28, height:28, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', color:'white' }}>
                {editing ? <Save size={13}/> : <Edit3 size={13}/>}
              </button>
              {editing && <button onClick={handleCancel} style={{ background:'rgba(239,68,68,0.15)', border:'1px solid rgba(239,68,68,0.3)', borderRadius:'50%', width:28, height:28, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', color:'#fca5a5', fontSize:13 }}>✕</button>}
            </div>
            <div style={{ display:'flex', gap:8 }}>
              <div style={{ background:'linear-gradient(135deg,#fbbf24,#f59e0b)', borderRadius:999, padding:'5px 14px', fontWeight:800, color:'white', fontSize:'13px' }}>⭐ {points.toLocaleString()}</div>
              <div style={{ background:'linear-gradient(135deg,#a855f7,#7c3aed)', borderRadius:999, padding:'5px 14px', fontWeight:800, color:'white', fontSize:'13px' }}>💎 {coins.toLocaleString()}</div>
            </div>
          </div>
          {profile?.character?.vibe && <span className="pill pill-cyan" style={{ textTransform:'capitalize', display:'inline-block', marginBottom:8, marginRight:6 }}>{profile.character.vibe.replace(/_/g,' ')}</span>}
          <StreakBadge profile={profile} />
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <div className="xp-bar" style={{ flex:1 }}><div className="xp-bar-fill" style={{ width:`${progress}%` }}/></div>
            <span style={{ color:'rgba(255,255,255,0.3)', fontSize:'10px', flexShrink:0 }}>{5-(events%5)} shows to Lvl {level+1}</span>
          </div>
          <p style={{ color:'rgba(255,255,255,0.25)', fontSize:'11px', margin:'4px 0 0' }}>{events} shows attended</p>
        </div>

        {/* Dev tools */}
        <div style={{ background:'rgba(251,191,36,0.06)', border:'1px solid rgba(251,191,36,0.2)', borderRadius:'1rem', padding:'10px 14px', marginBottom:12, display:'flex', alignItems:'center', justifyContent:'space-between', gap:10 }}>
          <div>
            <p style={{ color:'#fbbf24', fontWeight:700, fontSize:'12px', margin:'0 0 1px' }}>🛠️ Owner Dev Tools</p>
            <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'10px', margin:0 }}>Remove before public launch</p>
          </div>
          <div style={{ display:'flex', gap:6 }}>
            <button onClick={giveUnlimitedMoney} disabled={addingMoney} style={{ background:'linear-gradient(135deg,#fbbf24,#f59e0b)', border:'none', borderRadius:999, padding:'7px 12px', color:'white', fontWeight:800, fontSize:'11px', cursor:'pointer', opacity:addingMoney?0.6:1 }}>
              {addingMoney?'...':'💰 Rich'}
            </button>
            <button onClick={() => { localStorage.removeItem('bardfinder_tutorial_done'); window.location.href='/discover' }} style={{ background:'rgba(34,211,238,0.2)', border:'1px solid rgba(34,211,238,0.3)', borderRadius:999, padding:'7px 12px', color:'#22d3ee', fontWeight:800, fontSize:'11px', cursor:'pointer' }}>
              🎓 Tutorial
            </button>
            <button onClick={() => { localStorage.removeItem('bardfinder_quests') }} style={{ background:'rgba(168,85,247,0.2)', border:'1px solid rgba(168,85,247,0.3)', borderRadius:999, padding:'7px 12px', color:'#d8b4fe', fontWeight:800, fontSize:'11px', cursor:'pointer' }}>
              ⚡ Quests
            </button>
          </div>
        </div>


        {/* Support card */}
        <div style={{ background:'linear-gradient(135deg,rgba(34,211,238,0.08),rgba(168,85,247,0.08))', border:'1px solid rgba(34,211,238,0.2)', borderRadius:'1.25rem', padding:'14px 16px', marginBottom:14, display:'flex', alignItems:'center', gap:12 }}>
          <div style={{ flex:1 }}>
            <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'14px', margin:'0 0 3px' }}>❤️ Support BardFinder</p>
            <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>Help keep the map free for Toronto's music community</p>
          </div>
          <button
            onClick={() => setUpgradeTier('supporter')}
            style={{ background:'linear-gradient(135deg,#22d3ee,#a855f7)', border:'none', borderRadius:999, padding:'8px 16px', color:'white', fontWeight:800, fontSize:'12px', cursor:'pointer', flexShrink:0, fontFamily:'Poppins,sans-serif' }}
          >
            💜 $2.99/mo
          </button>
        </div>

        {/* Daily Quests */}
        <DailyQuests />

        {/* Tabs */}
        <div style={{ display:'flex', gap:8, marginBottom:14 }}>
          {[['info','👤 Info'],['gear','🎽 Gear'],['trophies','🏆 Trophies']].map(([t,label])=>(
            <button key={t} onClick={()=>setActiveTab(t)} style={{ flex:1, padding:'9px', borderRadius:999, fontWeight:700, fontSize:'11px', border:'1px solid', cursor:'pointer', background:activeTab===t?'linear-gradient(135deg,#22d3ee,#3b82f6)':'rgba(10,10,30,0.6)', color:activeTab===t?'white':'rgba(255,255,255,0.5)', borderColor:activeTab===t?'#22d3ee':'rgba(255,255,255,0.1)' }}>
              {label}
            </button>
          ))}
        </div>

        {/* Info tab */}
        {activeTab==='info' && (
          <div className="game-card" style={{ padding:'1.25rem' }}>
            <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:12 }}>
              <Music size={15} color="#22d3ee"/>
              <h3 style={{ color:'white', fontFamily:'Poppins,sans-serif', fontWeight:800, margin:0, fontSize:'0.95rem' }}>Fave Genres</h3>
            </div>
            {editing ? (
              <div>
                <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                  {GENRES.map(g=>(
                    <button key={g} onClick={()=>toggleGenre(g)} style={{ borderRadius:999, padding:'4px 11px', fontSize:'11px', fontWeight:700, border:'1px solid', cursor:'pointer', textTransform:'capitalize', background:form.favorite_genres.includes(g)?'linear-gradient(135deg,#22d3ee,#3b82f6)':'rgba(255,255,255,0.05)', color:form.favorite_genres.includes(g)?'white':'rgba(255,255,255,0.5)', borderColor:form.favorite_genres.includes(g)?'#22d3ee':'rgba(255,255,255,0.1)' }}>
                      {g.replace(/_/g,' ')}
                    </button>
                  ))}
                </div>
                <div style={{ display:'flex', gap:8, marginTop:12 }}>
                  <button onClick={handleSave} disabled={saving} style={{ flex:1, background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, padding:'9px', color:'white', fontWeight:700, cursor:'pointer' }}>{saving?'Saving...':'Save'}</button>
                  <button onClick={handleCancel} style={{ flex:1, background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:999, padding:'9px', color:'rgba(255,255,255,0.5)', fontWeight:700, cursor:'pointer' }}>Cancel</button>
                </div>
              </div>
            ) : (
              <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                {(profile?.favorite_genres||[]).map(g=><span key={g} className="pill pill-cyan" style={{ textTransform:'capitalize' }}>{g.replace(/_/g,' ')}</span>)}
                {(!profile?.favorite_genres||profile.favorite_genres.length===0) && <button onClick={startEditing} style={{ background:'none', border:'1px dashed rgba(255,255,255,0.15)', borderRadius:999, padding:'4px 14px', color:'rgba(255,255,255,0.25)', fontSize:'12px', cursor:'pointer' }}>+ Add genres</button>}
              </div>
            )}
          </div>
        )}

        {/* Gear tab */}
        {activeTab==='gear' && (
          <div className="game-card" style={{ padding:'1.25rem' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
              <h3 style={{ color:'white', fontFamily:'Poppins,sans-serif', fontWeight:800, margin:0, fontSize:'0.95rem' }}>Equipped Gear</h3>
              <button onClick={()=>navigate('/store')} style={{ background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, padding:'5px 12px', color:'white', fontWeight:700, fontSize:'11px', cursor:'pointer', display:'flex', alignItems:'center', gap:4 }}>
                <ShoppingBag size={11}/> Shop
              </button>
            </div>
            {Object.keys({hat:'🎩',shirt:'👕',pants:'👖',shoes:'👟',accessory:'🎸'}).map(slot=>(
              <div key={slot} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'9px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                <span style={{ fontSize:'12px', color:'rgba(255,255,255,0.4)', fontWeight:600, textTransform:'capitalize' }}>{slot}</span>
                {equipped[slot] ? (
                  <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <div style={{ width:12, height:12, borderRadius:3, background:equipped[slot].color, border:'1px solid rgba(255,255,255,0.2)' }}/>
                    <span style={{ fontSize:'12px', fontWeight:700, color:'white' }}>{equipped[slot].name}</span>
                  </div>
                ) : <span style={{ fontSize:'11px', color:'rgba(255,255,255,0.2)', fontStyle:'italic' }}>Empty</span>}
              </div>
            ))}
            <button onClick={()=>navigate('/edit-character')} style={{ width:'100%', marginTop:12, padding:'10px', background:'rgba(34,211,238,0.1)', border:'1px solid rgba(34,211,238,0.3)', borderRadius:'0.875rem', color:'#22d3ee', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>
              ✏️ Edit & Equip Items
            </button>
          </div>
        )}

        {/* Trophies tab */}
        {activeTab==='trophies' && (
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:14 }}>
              <div className="xp-bar" style={{ flex:1 }}><div className="xp-bar-fill" style={{ width:`${(earnedAchievements.length/ALL_ACHIEVEMENTS.length)*100}%` }}/></div>
              <span style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', fontWeight:700 }}>{earnedAchievements.length}/{ALL_ACHIEVEMENTS.length}</span>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10 }}>
              {ALL_ACHIEVEMENTS.map(a=>{
                const unlocked = events>=a.req
                return (
                  <div key={a.type} style={{ background:unlocked?`${a.color}12`:'rgba(10,10,30,0.7)', border:`1px solid ${unlocked?`${a.color}40`:'rgba(255,255,255,0.05)'}`, borderRadius:'1rem', padding:'14px 10px', textAlign:'center', opacity:unlocked?1:0.5 }}>
                    <div style={{ width:48, height:48, borderRadius:'50%', margin:'0 auto 8px', background:unlocked?`linear-gradient(135deg,${a.color},${a.color}88)`:'rgba(255,255,255,0.05)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem' }}>{a.icon}</div>
                    <p style={{ color:'white', fontWeight:700, margin:'0 0 2px', fontSize:'11px', fontFamily:'Poppins,sans-serif' }}>{a.title}</p>
                    <p style={{ color:'rgba(255,255,255,0.3)', margin:0, fontSize:'9px' }}>{a.req} shows</p>
                    {unlocked && <div style={{ marginTop:4, fontSize:'10px', color:a.color, fontWeight:700 }}>✓ Unlocked</div>}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Locked upgrades */}
        <div style={{ marginTop:16, marginLeft:'-1rem', marginRight:'-1rem' }}>
          <LockedFeaturesBar onUnlock={(tier)=>setUpgradeTier(tier)} />
        </div>
      </div>
    </div>
  )
}
