import React, { useState, useEffect } from 'react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../lib/AuthContext'
import { useVenueIndex } from '../lib/venues'
import { createMasterEvent, getUserVenues, searchArtists, inviteArtistToEvent } from '../lib/events'
import { useNavigate } from 'react-router-dom'

const GENRES = ['rock','pop','jazz','blues','country','electronic','hip_hop','reggae','folk','classical','indie','punk','metal','r&b','alternative']

export default function CreateEventPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(1) // 1=event details, 2=invite bands, 3=done
  const [venues, setVenues] = useState([])
  const [venueSearch, setVenueSearch] = useState('')
  const { venues: knownVenues } = useVenueIndex()
  const venueQuery = venueSearch.trim().toLowerCase()
  const venueMatches = venueQuery
    ? knownVenues
        .filter(v => v.name.toLowerCase().includes(venueQuery))
        .sort((a, b) => Number(!a.name.toLowerCase().startsWith(venueQuery)) - Number(!b.name.toLowerCase().startsWith(venueQuery)) || a.name.localeCompare(b.name))
    : []
  const [showVenueSuggestions, setShowVenueSuggestions] = useState(false)
  const [form, setForm] = useState({
    event_name: '',
    venue_id: '',
    venue_name: '',
    date: new Date().toISOString().split('T')[0],
    doors_time: '7:00 PM',
    end_time: '12:00 AM',
    ticket_price: 0,
    description: '',
    genre: 'indie',
  })
  const [createdEvent, setCreatedEvent] = useState(null)
  const [artistSearch, setArtistSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [invitedArtists, setInvitedArtists] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (user) getUserVenues(user.uid).then(setVenues)
  }, [user])

  const handleCreate = async () => {
    if (!form.event_name || !form.date) { setError('Please fill in event name and date'); return }
    setLoading(true)
    setError(null)
    try {
      const { id, inviteCode } = await createMasterEvent(user.uid, {
        ...form,
        promoter_name: profile?.username || user.displayName,
      })
      setCreatedEvent({ id, inviteCode })
      setStep(2)
    } catch (e) {
      setError(e.message)
    }
    setLoading(false)
  }

  const handleSearch = async (term) => {
    setArtistSearch(term)
    if (term.length < 2) { setSearchResults([]); return }
    const results = await searchArtists(term)
    setSearchResults(results)
  }

  const handleInvite = async (artist) => {
    if (invitedArtists.find(a => a.uid === artist.uid)) return
    await inviteArtistToEvent(createdEvent.id, artist.uid, artist.artist_name)
    setInvitedArtists(prev => [...prev, artist])
    setArtistSearch('')
    setSearchResults([])
  }

  const inputStyle = {
    width: '100%', padding: '10px 14px', borderRadius: '0.75rem',
    border: '1px solid rgba(34,211,238,0.3)',
    background: 'rgba(255,255,255,0.05)', color: 'white',
    fontSize: '14px', outline: 'none', boxSizing: 'border-box',
  }

  const labelStyle = { color: 'rgba(255,255,255,0.6)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 4, display: 'block' }

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 600, margin: '0 auto' }}>
      <PageHeader title='🎤 Create Event' />
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.8rem' }}>
          🎤 Create Event
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px' }}>Set up your show and invite bands</p>
      </div>

      {/* Step indicator */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 24 }}>
        {[1,2,3].map(s => (
          <React.Fragment key={s}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              background: step >= s ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(255,255,255,0.1)',
              border: `2px solid ${step >= s ? '#22d3ee' : 'rgba(255,255,255,0.2)'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: '13px', color: 'white',
            }}>{s}</div>
            {s < 3 && <div style={{ width: 40, height: 2, background: step > s ? '#22d3ee' : 'rgba(255,255,255,0.1)' }} />}
          </React.Fragment>
        ))}
      </div>

      {/* Step 1: Event details */}
      {step === 1 && (
        <div style={{ background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem', padding: '1.5rem' }}>
          <h2 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 20, fontSize: '1.1rem' }}>Event Details</h2>

          {error && <div style={{ background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 8, padding: '8px 12px', color: '#fca5a5', fontSize: '13px', marginBottom: 16 }}>{error}</div>}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={labelStyle}>EVENT NAME *</label>
              <input style={inputStyle} placeholder="e.g. Queen West Punk Night" value={form.event_name} onChange={e => setForm({...form, event_name: e.target.value})} />
            </div>

            <div>
              <label style={labelStyle}>VENUE NAME *</label>
              {/* Venue autocomplete */}
              <div style={{ position:'relative' }}>
                <input
                  style={inputStyle}
                  placeholder="Search venues..."
                  value={venueSearch || form.venue_name}
                  onChange={e => {
                    setVenueSearch(e.target.value)
                    setForm({...form, venue_name: e.target.value, venue_id: ''})
                    setShowVenueSuggestions(true)
                  }}
                  onFocus={() => setShowVenueSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowVenueSuggestions(false), 200)}
                />
                {showVenueSuggestions && venueSearch.length > 0 && (
                  <div style={{ position:'absolute', top:'100%', left:0, right:0, background:'rgba(10,10,30,0.98)', border:'1px solid rgba(34,211,238,0.3)', borderRadius:'0.875rem', zIndex:100, maxHeight:200, overflowY:'auto', marginTop:4, boxShadow:'0 8px 24px rgba(0,0,0,0.5)' }}>
                    {venueMatches
                      .slice(0,6)
                      .map(v => (
                        <button key={v.id} onMouseDown={() => {
                          setForm({...form, venue_id: v.id, venue_name: v.name})
                          setVenueSearch(v.name)
                          setShowVenueSuggestions(false)
                        }} style={{ width:'100%', padding:'10px 14px', background:'none', border:'none', color:'white', textAlign:'left', cursor:'pointer', fontSize:'13px', borderBottom:'1px solid rgba(255,255,255,0.05)', display:'flex', flexDirection:'column', gap:2 }}>
                          <span style={{ fontWeight:700 }}>{v.name}</span>
                          <span style={{ color:'rgba(255,255,255,0.4)', fontSize:'11px' }}>{v.address}</span>
                        </button>
                      ))
                    }
                    {venueMatches.length === 0 && (
                      <div style={{ padding:'12px 14px', color:'rgba(255,255,255,0.4)', fontSize:'13px' }}>
                        No venues found — we'll add it manually
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={labelStyle}>DATE *</label>
                <input type="date" style={inputStyle} value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
              </div>
              <div>
                <label style={labelStyle}>TICKET PRICE</label>
                <input type="number" style={inputStyle} placeholder="0 for free" value={form.ticket_price} onChange={e => setForm({...form, ticket_price: Number(e.target.value)})} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={labelStyle}>DOORS OPEN</label>
                <input style={inputStyle} placeholder="7:00 PM" value={form.doors_time} onChange={e => setForm({...form, doors_time: e.target.value})} />
              </div>
              <div>
                <label style={labelStyle}>END TIME</label>
                <input style={inputStyle} placeholder="12:00 AM" value={form.end_time} onChange={e => setForm({...form, end_time: e.target.value})} />
              </div>
            </div>

            <div>
              <label style={labelStyle}>MAIN GENRE</label>
              <select style={inputStyle} value={form.genre} onChange={e => setForm({...form, genre: e.target.value})}>
                {GENRES.map(g => <option key={g} value={g}>{g.replace('_',' ')}</option>)}
              </select>
            </div>

            <div>
              <label style={labelStyle}>DESCRIPTION</label>
              <textarea style={{...inputStyle, minHeight: 80, resize: 'vertical'}} placeholder="Tell people about the night..." value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
            </div>
          </div>

          <button onClick={handleCreate} disabled={loading} style={{
            marginTop: 20, width: '100%', padding: '12px',
            background: 'linear-gradient(135deg,#22d3ee,#3b82f6)',
            border: 'none', borderRadius: 999, color: 'white',
            fontWeight: 800, fontSize: '15px', cursor: 'pointer',
            fontFamily: 'Poppins,sans-serif',
            opacity: loading ? 0.7 : 1,
          }}>
            {loading ? 'Creating...' : 'Create Event →'}
          </button>
        </div>
      )}

      {/* Step 2: Invite bands */}
      {step === 2 && createdEvent && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Invite code card */}
          <div style={{
            background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)',
            border: '1px solid rgba(251,191,36,0.4)', borderRadius: '1.25rem',
            padding: '1.5rem', textAlign: 'center',
          }}>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 8 }}>YOUR EVENT INVITE CODE</p>
            <div style={{
              fontSize: '2.5rem', fontWeight: 900, color: '#fbbf24',
              fontFamily: 'Poppins,sans-serif', letterSpacing: '0.2em',
              textShadow: '0 0 20px rgba(251,191,36,0.5)',
            }}>
              {createdEvent.inviteCode}
            </div>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', marginTop: 8 }}>
              Share this code with bands who aren't on the app yet
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button onClick={() => navigator.clipboard.writeText(createdEvent.inviteCode)} style={{
                flex: 1, background: 'rgba(251,191,36,0.2)', border: '1px solid rgba(251,191,36,0.4)',
                borderRadius: 999, padding: '8px 12px', color: '#fbbf24',
                fontWeight: 700, fontSize: '12px', cursor: 'pointer',
              }}>
                📋 Copy Code
              </button>
              <button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/event/${createdEvent.id}/landing`)} style={{
                flex: 1, background: 'rgba(34,211,238,0.2)', border: '1px solid rgba(34,211,238,0.4)',
                borderRadius: 999, padding: '8px 12px', color: '#22d3ee',
                fontWeight: 700, fontSize: '12px', cursor: 'pointer',
              }}>
                🔗 Copy Share Link
              </button>
            </div>
          </div>

          {/* Search & invite registered artists */}
          <div style={{
            background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)',
            border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem',
            padding: '1.5rem',
          }}>
            <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 4, fontSize: '1rem' }}>
              🎸 Invite Registered Artists
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', marginBottom: 14 }}>
              Search for artists already on BardFinder and invite them directly
            </p>

            <div style={{ position: 'relative' }}>
              <input
                style={inputStyle}
                placeholder="Search artist name..."
                value={artistSearch}
                onChange={e => handleSearch(e.target.value)}
              />
              {searchResults.length > 0 && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0, right: 0,
                  background: 'rgba(15,15,40,0.98)', border: '1px solid rgba(34,211,238,0.3)',
                  borderRadius: '0.75rem', marginTop: 4, zIndex: 10, overflow: 'hidden',
                }}>
                  {searchResults.map(a => (
                    <button key={a.id} onClick={() => handleInvite(a)} style={{
                      width: '100%', padding: '10px 14px', background: 'none',
                      border: 'none', borderBottom: '1px solid rgba(255,255,255,0.05)',
                      color: 'white', textAlign: 'left', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', gap: 10,
                    }}>
                      <span style={{ fontSize: '1.2rem' }}>🎸</span>
                      <div>
                        <p style={{ margin: 0, fontWeight: 700, fontSize: '13px' }}>{a.artist_name}</p>
                        <p style={{ margin: 0, fontSize: '11px', color: 'rgba(255,255,255,0.4)' }}>{a.genre}</p>
                      </div>
                      <span style={{ marginLeft: 'auto', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)', borderRadius: 999, padding: '3px 10px', fontSize: '11px', fontWeight: 700 }}>Invite</span>
                    </button>
                  ))}
                </div>
              )}
              {artistSearch.length >= 2 && searchResults.length === 0 && (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'rgba(15,15,40,0.98)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '0.75rem', marginTop: 4, padding: '12px', color: 'rgba(255,255,255,0.4)', fontSize: '13px', textAlign: 'center' }}>
                  No artists found — share your invite code instead!
                </div>
              )}
            </div>

            {/* Invited list */}
            {invitedArtists.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 8 }}>INVITED ({invitedArtists.length})</p>
                {invitedArtists.map(a => (
                  <div key={a.uid} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <span>🎸</span>
                    <span style={{ color: 'white', fontSize: '13px', fontWeight: 600 }}>{a.artist_name}</span>
                    <span style={{ marginLeft: 'auto', background: 'rgba(34,211,238,0.15)', border: '1px solid rgba(34,211,238,0.3)', borderRadius: 999, padding: '2px 8px', fontSize: '10px', color: '#22d3ee', fontWeight: 700 }}>Invited ✓</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => setStep(3)} style={{
              flex: 1, padding: '12px',
              background: 'linear-gradient(135deg,#22d3ee,#3b82f6)',
              border: 'none', borderRadius: 999, color: 'white',
              fontWeight: 800, fontSize: '14px', cursor: 'pointer',
              fontFamily: 'Poppins,sans-serif',
            }}>
              Done → View Event
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Done */}
      {step === 3 && createdEvent && (
        <div style={{
          background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)',
          border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem',
          padding: '2rem', textAlign: 'center',
        }}>
          <div style={{ fontSize: '3rem', marginBottom: 12 }}>🎉</div>
          <h2 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 900, marginBottom: 8 }}>Event Created!</h2>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', marginBottom: 24 }}>
            Your event is live. Share the invite code <strong style={{ color: '#fbbf24' }}>{createdEvent.inviteCode}</strong> with bands to join.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button onClick={() => navigate(`/event/${createdEvent.id}`)} style={{
              padding: '12px', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)',
              border: 'none', borderRadius: 999, color: 'white',
              fontWeight: 800, fontSize: '14px', cursor: 'pointer',
            }}>
              🎤 Manage Event
            </button>
            <button onClick={() => navigate('/map')} style={{
              padding: '12px', background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.15)', borderRadius: 999, color: 'rgba(255,255,255,0.7)',
              fontWeight: 700, fontSize: '14px', cursor: 'pointer',
            }}>
              🗺️ Back to Map
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
