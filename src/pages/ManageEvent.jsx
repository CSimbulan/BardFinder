import React, { useState, useEffect } from 'react'
import PageHeader from '../components/PageHeader'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { getMasterEvent, getEventLineup, getPendingSlots, approveSlot, rejectSlot, searchArtists, inviteArtistToEvent } from '../lib/events'


export default function ManageEventPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [event, setEvent] = useState(null)
  const [lineup, setLineup] = useState([])
  const [pending, setPending] = useState([])
  const [loading, setLoading] = useState(true)
  const [artistSearch, setArtistSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [activeTab, setActiveTab] = useState('lineup')

  useEffect(() => { loadData() }, [id])

  const [error, setError] = useState(null)

  const loadData = async () => {
    try {
      setLoading(true)
      const [ev, lu, pe] = await Promise.all([
        getMasterEvent(id).catch(() => null),
        getEventLineup(id).catch(() => []),
        getPendingSlots(id).catch(() => []),
      ])
      setEvent(ev)
      setLineup(lu || [])
      setPending(pe || [])
    } catch (e) {
      console.error('ManageEvent load error:', e)
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleApprove = async (slotId) => {
    await approveSlot(slotId)
    loadData()
  }

  const handleReject = async (slotId) => {
    await rejectSlot(slotId)
    loadData()
  }

  const handleSearch = async (term) => {
    setArtistSearch(term)
    if (term.length < 2) { setSearchResults([]); return }
    const results = await searchArtists(term)
    setSearchResults(results)
  }

  const handleInvite = async (artist) => {
    await inviteArtistToEvent(id, artist.uid, artist.artist_name)
    setArtistSearch('')
    setSearchResults([])
    loadData()
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div style={{ width: 40, height: 40, border: '4px solid rgba(34,211,238,0.3)', borderTop: '4px solid #22d3ee', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
    </div>
  )

  if (error) return (
    <div style={{ padding: '2rem', textAlign: 'center', color: 'white' }}>
      <p style={{ color:'#fca5a5', marginBottom:8 }}>⚠️ Error loading event</p>
      <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', marginBottom:16 }}>{error}</p>
      <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'11px', marginBottom:16 }}>Check your Firebase rules haven't expired</p>
      <button onClick={() => navigate('/my-events')} style={{ color:'#22d3ee', background:'none', border:'none', cursor:'pointer', fontWeight:700 }}>← Back to Events</button>
    </div>
  )

  if (!event) return (
    <div style={{ padding: '2rem', textAlign: 'center', color: 'white' }}>
      <p style={{ color:'rgba(255,255,255,0.5)', marginBottom:8 }}>Event not found.</p>
      <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'12px', marginBottom:16 }}>It may have been deleted or you may not have permission to view it.</p>
      <button onClick={() => navigate('/my-events')} style={{ color:'#22d3ee', background:'none', border:'none', cursor:'pointer', fontWeight:700 }}>← Back to Events</button>
    </div>
  )

  const cardStyle = {
    background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)',
    border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem',
    padding: '1.25rem', marginBottom: 14,
  }

  const inputStyle = {
    width: '100%', padding: '10px 14px', borderRadius: '0.75rem',
    border: '1px solid rgba(34,211,238,0.3)',
    background: 'rgba(255,255,255,0.05)', color: 'white',
    fontSize: '14px', outline: 'none', boxSizing: 'border-box',
  }

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 600, margin: '0 auto' }}>
      <PageHeader title='🎤 Manage Event' />
      {/* Header */}
      <button onClick={() => navigate(-1)} style={{ color: 'rgba(255,255,255,0.5)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '13px', marginBottom: 16 }}>← Back</button>

      <div style={cardStyle}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.5rem', margin: '0 0 4px' }}>{event.event_name}</h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', margin: 0 }}>{event.venue_name} · {event.date} · Doors {event.doors_time}</p>

        {/* Invite code */}
        <div style={{ marginTop: 14, background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.3)', borderRadius: '0.75rem', padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '10px', fontWeight: 700, letterSpacing: '0.1em', margin: '0 0 2px' }}>INVITE CODE</p>
            <p style={{ color: '#fbbf24', fontWeight: 900, fontSize: '1.4rem', fontFamily: 'Poppins,sans-serif', margin: 0, letterSpacing: '0.15em' }}>{event.invite_code}</p>
          </div>
          <button onClick={() => navigator.clipboard.writeText(event.invite_code)} style={{ background: 'rgba(251,191,36,0.2)', border: '1px solid rgba(251,191,36,0.4)', borderRadius: 999, padding: '6px 12px', color: '#fbbf24', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}>
            📋 Copy
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        {[['lineup', `✅ Lineup (${lineup.length})`], ['pending', `⏳ Requests (${pending.length})`], ['invite', '🎸 Invite']].map(([tab, label]) => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{
            flex: 1, padding: '8px', borderRadius: 999, fontWeight: 700, fontSize: '12px',
            border: '1px solid', cursor: 'pointer',
            background: activeTab === tab ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(10,10,30,0.6)',
            color: activeTab === tab ? 'white' : 'rgba(255,255,255,0.5)',
            borderColor: activeTab === tab ? '#22d3ee' : 'rgba(255,255,255,0.1)',
          }}>{label}</button>
        ))}
      </div>

      {/* Lineup tab */}
      {activeTab === 'lineup' && (
        lineup.length === 0 ? (
          <div style={{ ...cardStyle, textAlign: 'center' }}>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>No approved bands yet. Approve requests or invite artists!</p>
          </div>
        ) : (
          lineup.map((slot, i) => (
            <div key={slot.id} style={{ ...cardStyle, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: 'white', flexShrink: 0 }}>{i+1}</div>
              <div style={{ flex: 1 }}>
                <p style={{ color: 'white', fontWeight: 700, margin: 0, fontSize: '14px' }}>{slot.artist_name}</p>
                <p style={{ color: 'rgba(255,255,255,0.4)', margin: 0, fontSize: '12px' }}>{slot.set_time} · {slot.genre} · {slot.set_length}min</p>
              </div>
              <span style={{ background: 'rgba(34,211,238,0.15)', border: '1px solid rgba(34,211,238,0.3)', borderRadius: 999, padding: '3px 10px', fontSize: '11px', color: '#22d3ee', fontWeight: 700 }}>✓ Confirmed</span>
            </div>
          ))
        )
      )}

      {/* Pending tab */}
      {activeTab === 'pending' && (
        pending.length === 0 ? (
          <div style={{ ...cardStyle, textAlign: 'center' }}>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>No pending requests right now.</p>
          </div>
        ) : (
          pending.map(slot => (
            <div key={slot.id} style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                <div>
                  <p style={{ color: 'white', fontWeight: 700, margin: '0 0 2px', fontSize: '14px' }}>{slot.artist_name}</p>
                  <p style={{ color: 'rgba(255,255,255,0.4)', margin: 0, fontSize: '12px' }}>
                    {slot.status === 'invited' ? '📨 Awaiting their response' : `Requested · ${slot.set_time} · ${slot.genre}`}
                  </p>
                </div>
                <span style={{
                  background: slot.status === 'invited' ? 'rgba(168,85,247,0.2)' : 'rgba(251,191,36,0.2)',
                  border: `1px solid ${slot.status === 'invited' ? 'rgba(168,85,247,0.4)' : 'rgba(251,191,36,0.4)'}`,
                  borderRadius: 999, padding: '3px 10px', fontSize: '10px',
                  color: slot.status === 'invited' ? '#d8b4fe' : '#fbbf24', fontWeight: 700,
                }}>
                  {slot.status === 'invited' ? 'Invited' : 'Pending'}
                </span>
              </div>
              {slot.status === 'pending' && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => handleApprove(slot.id)} style={{ flex: 1, padding: '8px', background: 'linear-gradient(135deg,#22c55e,#16a34a)', border: 'none', borderRadius: 999, color: 'white', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>✓ Approve</button>
                  <button onClick={() => handleReject(slot.id)} style={{ flex: 1, padding: '8px', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 999, color: '#fca5a5', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>✕ Reject</button>
                </div>
              )}
            </div>
          ))
        )
      )}

      {/* Invite tab */}
      {activeTab === 'invite' && (
        <div style={cardStyle}>
          <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 4, fontSize: '1rem' }}>Search & Invite Artists</h3>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', marginBottom: 14 }}>Find registered artists and invite them directly</p>
          <div style={{ position: 'relative' }}>
            <input style={inputStyle} placeholder="Search artist name..." value={artistSearch} onChange={e => handleSearch(e.target.value)} />
            {searchResults.length > 0 && (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'rgba(15,15,40,0.98)', border: '1px solid rgba(34,211,238,0.3)', borderRadius: '0.75rem', marginTop: 4, zIndex: 10, overflow: 'hidden' }}>
                {searchResults.map(a => (
                  <button key={a.id} onClick={() => handleInvite(a)} style={{ width: '100%', padding: '10px 14px', background: 'none', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.05)', color: 'white', textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: '1.2rem' }}>🎸</span>
                    <div style={{ flex: 1 }}>
                      <p style={{ margin: 0, fontWeight: 700, fontSize: '13px' }}>{a.artist_name}</p>
                      <p style={{ margin: 0, fontSize: '11px', color: 'rgba(255,255,255,0.4)' }}>{a.genre}</p>
                    </div>
                    <span style={{ background: 'linear-gradient(135deg,#22d3ee,#3b82f6)', borderRadius: 999, padding: '3px 10px', fontSize: '11px', fontWeight: 700 }}>Invite</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
