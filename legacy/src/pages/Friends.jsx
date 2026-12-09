import React, { useState, useEffect } from 'react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../lib/AuthContext'
import { db } from '../lib/firebase'
import { collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, query, where, serverTimestamp } from 'firebase/firestore'

// Friend code is a short hash of the user's uid — safe, no email exposed
function getFriendCode(uid) {
  if (!uid) return '------'
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[uid.charCodeAt(i % uid.length) % chars.length]
  }
  return code
}

const AVATAR_EMOJIS = { rocker:'🎸', jazzhead:'🎷', raver:'🎧', hipster:'🎻', punk:'🤘', folkie:'🪕', default:'🎵' }

function Avatar({ profile, size = 48 }) {
  const vibe = profile?.character?.vibe || 'default'
  const color = profile?.character?.outfit || '#1e40af'
  return (
    <div style={{ width:size, height:size, borderRadius:'50%', background:`linear-gradient(135deg, ${color}, ${color}88)`, border:'2px solid rgba(34,211,238,0.4)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:size*0.45, flexShrink:0, boxShadow:`0 0 12px ${color}40` }}>
      {AVATAR_EMOJIS[vibe] || '🎵'}
    </div>
  )
}

export default function FriendsPage() {
  const { user, profile } = useAuth()
  const [tab, setTab] = useState('friends')
  const [friends, setFriends] = useState([])
  const [requests, setRequests] = useState([])
  const [searchCode, setSearchCode] = useState('')
  const [searchResult, setSearchResult] = useState(null)
  const [searching, setSearching] = useState(false)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  const myCode = getFriendCode(user?.uid)

  useEffect(() => { if (user) loadFriends() }, [user])

  const loadFriends = async () => {
    setLoading(true)
    try {
      const q1 = query(collection(db,'friendships'), where('user_ids','array-contains',user.uid), where('status','==','accepted'))
      const snap1 = await getDocs(q1)
      const list = []
      for (const d of snap1.docs) {
        const data = d.data()
        const otherUid = data.user_ids.find(id => id !== user.uid)
        const pSnap = await getDoc(doc(db,'profiles',otherUid))
        if (pSnap.exists()) list.push({ id:d.id, uid:otherUid, ...pSnap.data() })
      }
      setFriends(list)
      const q2 = query(collection(db,'friendships'), where('to_uid','==',user.uid), where('status','==','pending'))
      const snap2 = await getDocs(q2)
      const reqs = []
      for (const d of snap2.docs) {
        const data = d.data()
        const pSnap = await getDoc(doc(db,'profiles',data.from_uid))
        if (pSnap.exists()) reqs.push({ id:d.id, uid:data.from_uid, ...pSnap.data() })
      }
      setRequests(reqs)
    } catch(e) { console.error(e) }
    setLoading(false)
  }

  const handleSearchByCode = async () => {
    if (searchCode.length < 6) return
    setSearching(true)
    setSearchResult(null)
    try {
      const snap = await getDocs(collection(db,'profiles'))
      const match = snap.docs.find(d => getFriendCode(d.data().uid) === searchCode.toUpperCase())
      if (match) setSearchResult({ uid: match.id, ...match.data() })
      else setSearchResult(null)
    } catch(e) {}
    setSearching(false)
  }

  const sendRequest = async (toUser) => {
    await addDoc(collection(db,'friendships'), { user_ids:[user.uid,toUser.uid], from_uid:user.uid, to_uid:toUser.uid, status:'pending', created_at:serverTimestamp() })
    setSearchResult(null)
    setSearchCode('')
    alert(`Friend request sent to ${toUser.username}! 🎵`)
  }

  const accept = async (f) => { await updateDoc(doc(db,'friendships',f.id),{status:'accepted'}); loadFriends() }
  const decline = async (f) => { await deleteDoc(doc(db,'friendships',f.id)); loadFriends() }
  const remove = async (f) => { if (!confirm('Remove friend?')) return; await deleteDoc(doc(db,'friendships',f.id)); loadFriends() }

  const copyCode = () => {
    navigator.clipboard.writeText(myCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const card = { background:'rgba(10,10,30,0.85)', backdropFilter:'blur(12px)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1.25rem', padding:'1rem', marginBottom:10 }

  return (
    <div className="page-enter" style={{ padding:'0 1rem 6rem', maxWidth:600, margin:'0 auto' }}>
      <PageHeader title='👥 Friends' subtitle={"See who's going to shows"} />
      <div style={{ textAlign:'center', marginBottom:24 }}>
        <h1 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'2rem', margin:'0 0 4px' }}>👥 Friends</h1>
        <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'13px' }}>See who's going to the same shows</p>
      </div>

      {/* My friend code */}
      <div style={{ background:'linear-gradient(135deg,rgba(34,211,238,0.1),rgba(59,130,246,0.1))', border:'1px solid rgba(34,211,238,0.25)', borderRadius:'1.25rem', padding:'1.25rem', marginBottom:16 }}>
        <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', margin:'0 0 8px' }}>YOUR FRIEND CODE</p>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <span style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, fontSize:'2rem', color:'#22d3ee', letterSpacing:'0.2em', textShadow:'0 0 20px rgba(34,211,238,0.5)' }}>{myCode}</span>
          <button onClick={copyCode} style={{ background: copied ? 'rgba(34,197,94,0.2)' : 'rgba(34,211,238,0.15)', border:`1px solid ${copied ? 'rgba(34,197,94,0.4)' : 'rgba(34,211,238,0.3)'}`, borderRadius:999, padding:'6px 14px', color: copied ? '#86efac' : '#22d3ee', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>
            {copied ? '✓ Copied!' : '📋 Copy'}
          </button>
        </div>
        <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'11px', marginTop:8 }}>Share this code with friends — no email or real name exposed</p>
      </div>

      {/* Search by code */}
      <div style={{ ...card, marginBottom:16 }}>
        <p className="section-title">ADD FRIEND BY CODE</p>
        <div style={{ display:'flex', gap:8 }}>
          <input
            style={{ flex:1, padding:'10px 14px', borderRadius:'0.75rem', border:'1px solid rgba(34,211,238,0.3)', background:'rgba(255,255,255,0.06)', color:'white', fontSize:'15px', outline:'none', letterSpacing:'0.1em', fontWeight:700, textTransform:'uppercase' }}
            placeholder="ENTER CODE"
            value={searchCode}
            onChange={e => setSearchCode(e.target.value.toUpperCase().slice(0,6))}
            maxLength={6}
          />
          <button onClick={handleSearchByCode} disabled={searchCode.length < 6 || searching} style={{ padding:'10px 16px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:'0.75rem', color:'white', fontWeight:700, fontSize:'13px', cursor:'pointer', opacity: searchCode.length < 6 ? 0.5 : 1 }}>
            {searching ? '...' : 'Find'}
          </button>
        </div>

        {searchCode.length >= 6 && !searching && !searchResult && (
          <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'12px', marginTop:8 }}>No user found with that code.</p>
        )}

        {searchResult && (
          <div style={{ marginTop:12, display:'flex', alignItems:'center', gap:12, padding:'10px', background:'rgba(34,211,238,0.08)', border:'1px solid rgba(34,211,238,0.2)', borderRadius:'0.75rem' }}>
            <Avatar profile={searchResult} size={44} />
            <div style={{ flex:1 }}>
              <p style={{ color:'white', fontWeight:700, margin:0, fontSize:'14px' }}>{searchResult.username}</p>
              <p style={{ color:'rgba(255,255,255,0.4)', margin:0, fontSize:'11px' }}>Level {searchResult.level||1} · {searchResult.total_events_attended||0} shows</p>
            </div>
            <button onClick={() => sendRequest(searchResult)} style={{ background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, padding:'6px 14px', color:'white', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>+ Add</button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:8, marginBottom:14 }}>
        {[['friends',`🎵 Friends (${friends.length})`],['requests',`📨 Requests (${requests.length})`]].map(([t,label]) => (
          <button key={t} onClick={() => setTab(t)} style={{ flex:1, padding:'9px', borderRadius:999, fontWeight:700, fontSize:'12px', border:'1px solid', cursor:'pointer', background: tab===t ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(10,10,30,0.6)', color: tab===t ? 'white' : 'rgba(255,255,255,0.5)', borderColor: tab===t ? '#22d3ee' : 'rgba(255,255,255,0.1)' }}>{label}</button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign:'center', padding:40 }}>
          <div style={{ width:32, height:32, border:'3px solid rgba(34,211,238,0.3)', borderTop:'3px solid #22d3ee', borderRadius:'50%', animation:'spin 1s linear infinite', margin:'0 auto' }} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      ) : tab === 'friends' ? (
        friends.length === 0 ? (
          <div style={{ textAlign:'center', padding:'3rem' }}>
            <div style={{ fontSize:'3rem', marginBottom:12 }}>👥</div>
            <p style={{ color:'rgba(255,255,255,0.4)', fontWeight:700 }}>No friends yet</p>
            <p style={{ color:'rgba(255,255,255,0.25)', fontSize:'13px' }}>Share your friend code to connect!</p>
          </div>
        ) : friends.map(f => (
          <div key={f.id} style={card}>
            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
              <div style={{ position:'relative' }}>
                <Avatar profile={f} size={52} />
                <div className="online-dot" style={{ position:'absolute', bottom:2, right:2 }} />
              </div>
              <div style={{ flex:1 }}>
                <p style={{ color:'white', fontWeight:800, margin:'0 0 2px', fontFamily:'Poppins,sans-serif' }}>{f.username}</p>
                <div style={{ display:'flex', gap:8 }}>
                  <span className="pill pill-cyan">Lvl {f.level||1}</span>
                  <span style={{ color:'rgba(255,255,255,0.4)', fontSize:'11px', alignSelf:'center' }}>🎵 {f.total_events_attended||0} shows</span>
                </div>
              </div>
              <button onClick={() => remove(f)} style={{ background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.2)', borderRadius:999, padding:'5px 10px', color:'#fca5a5', fontWeight:700, fontSize:'11px', cursor:'pointer' }}>Remove</button>
            </div>
            {/* Trophy comparison */}
            <div style={{ marginTop:10, padding:'10px 12px', background:'rgba(255,255,255,0.03)', borderRadius:'0.75rem', border:'1px solid rgba(255,255,255,0.05)' }}>
              <p className="section-title" style={{ marginBottom:8 }}>TROPHY COMPARISON</p>
              <div style={{ display:'flex', justifyContent:'space-around' }}>
                {[['You', profile?.total_events_attended||0, profile?.points||0],
                  [f.username, f.total_events_attended||0, f.points||0]].map(([name,shows,pts]) => (
                  <div key={name} style={{ textAlign:'center' }}>
                    <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', margin:'0 0 4px' }}>{name}</p>
                    <p style={{ color:'white', fontWeight:900, fontSize:'1.2rem', margin:'0 0 2px', fontFamily:'Poppins,sans-serif' }}>{shows}</p>
                    <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', margin:0 }}>🎵 shows</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))
      ) : (
        requests.length === 0 ? (
          <div style={{ textAlign:'center', padding:'3rem' }}>
            <p style={{ color:'rgba(255,255,255,0.4)', fontWeight:700 }}>No pending requests</p>
          </div>
        ) : requests.map(r => (
          <div key={r.id} style={card}>
            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
              <Avatar profile={r} size={48} />
              <div style={{ flex:1 }}>
                <p style={{ color:'white', fontWeight:700, margin:0 }}>{r.username}</p>
                <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>wants to be friends</p>
              </div>
              <div style={{ display:'flex', gap:6 }}>
                <button onClick={() => accept(r)} style={{ background:'linear-gradient(135deg,#22c55e,#16a34a)', border:'none', borderRadius:999, padding:'6px 14px', color:'white', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>Accept</button>
                <button onClick={() => decline(r)} style={{ background:'rgba(239,68,68,0.15)', border:'1px solid rgba(239,68,68,0.3)', borderRadius:999, padding:'6px 14px', color:'#fca5a5', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>Decline</button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  )
}
