import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { TORONTO_EVENTS } from '../data/mockData'
import { useVenue, useVenueIndex, useOpenStatus, venueHours, venuePoints } from '../lib/venues'
import { format, isToday, parseISO } from 'date-fns'
import PageHeader from '../components/PageHeader'
import CheckInReward from '../components/CheckInReward'
import HostingRequest from '../components/HostingRequest'
import { getVenueHostingRequestCount } from '../lib/venueRequests'

const VENUE_ICONS = { bar:'🍺', pub:'🍻', club:'🌃', music_venue:'🎸', concert_hall:'🏛️', restaurant:'🍽️', outdoor_space:'🌳', cafe:'☕', theater:'🎭', other:'🎶' }
const GENRE_COLORS = { rock:'#ef4444', pop:'#ec4899', jazz:'#f59e0b', blues:'#3b82f6', electronic:'#a855f7', hip_hop:'#f97316', folk:'#84cc16', indie:'#22d3ee', punk:'#ec4899', metal:'#6b7280', default:'#22d3ee' }

// Community tips — in a real app these come from Firestore
const MOCK_TIPS = {
  'el-mocambo':       ['Get there by 8:30 — fills up fast', 'Park on Spadina side street, not the lot', 'Bar upstairs has shorter lines'],
  'horseshoe-tavern': ['Standing room only after 9pm', 'Best sound near the back left pillar', '$2 off draft before 9'],
  'rivoli':           ['Book a table or you\'re stuck at the bar', 'Kitchen stays open during shows', 'Parking on Queen W is brutal, take the TTC'],
}

function StatPill({ icon, label, value, color = '#22d3ee' }) {
  return (
    <div style={{ background:`${color}10`, border:`1px solid ${color}30`, borderRadius:'0.875rem', padding:'10px 14px', display:'flex', flexDirection:'column', gap:2 }}>
      <span style={{ fontSize:'1.1rem' }}>{icon}</span>
      <span style={{ color:'rgba(255,255,255,0.4)', fontSize:'9px', fontWeight:700, letterSpacing:'0.1em' }}>{label}</span>
      <span style={{ color:'white', fontWeight:800, fontSize:'13px', fontFamily:'Poppins,sans-serif' }}>{value}</span>
    </div>
  )
}

// Opening hours, website and Instagram for the venue.
function HoursCard({ venue }) {
  const status = useOpenStatus(venue)
  const hasHours = !!venueHours(venue)
  const color = !status ? 'rgba(255,255,255,0.4)' : status.unknown ? '#fbbf24' : status.isOpen ? '#86efac' : '#fca5a5'
  const instagramUrl = venue.instagram ? `https://www.instagram.com/${venue.instagram.replace(/^@/, '')}/` : null
  return (
    <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1.25rem', padding:'1.25rem', marginBottom:14 }}>
      <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', margin:'0 0 10px' }}>HOURS</p>
      {!hasHours && <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'13px', margin:0 }}>Hours not listed yet.</p>}
      {hasHours && !status && <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'13px', margin:0 }}>Checking hours</p>}
      {status && (
        <>
          <p style={{ color, fontWeight:800, fontSize:'14px', margin:'0 0 10px', fontFamily:'Poppins,sans-serif' }}>{status.label}</p>
          <div style={{ display:'grid', gridTemplateColumns:'auto 1fr', columnGap:16, rowGap:4 }}>
            {status.weekly.map(d => (
              <React.Fragment key={d.day}>
                <span style={{ color: d.isToday ? 'white' : 'rgba(255,255,255,0.45)', fontSize:'12px', fontWeight: d.isToday ? 800 : 600 }}>{d.day}</span>
                <span style={{ color: d.isToday ? 'white' : 'rgba(255,255,255,0.45)', fontSize:'12px', fontWeight: d.isToday ? 800 : 400 }}>{d.text}</span>
              </React.Fragment>
            ))}
          </div>
        </>
      )}
      {(venue.website || instagramUrl) && (
        <div style={{ display:'flex', gap:8, marginTop:12 }}>
          {venue.website && <a href={venue.website} target="_blank" rel="noreferrer" style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'0.75rem', color:'rgba(255,255,255,0.6)', fontWeight:700, fontSize:'12px', textDecoration:'none' }}>🌐 Website</a>}
          {instagramUrl && <a href={instagramUrl} target="_blank" rel="noreferrer" style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', background:'rgba(225,48,108,0.1)', border:'1px solid rgba(225,48,108,0.25)', borderRadius:'0.75rem', color:'#e1306c', fontWeight:700, fontSize:'12px', textDecoration:'none' }}>📸 Instagram</a>}
        </div>
      )}
      {venue.source === 'osm' && (
        <p style={{ color:'rgba(255,255,255,0.25)', fontSize:'10px', margin:'10px 0 0' }}>
          Venue details © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" style={{ color:'inherit' }}>OpenStreetMap</a> contributors
        </p>
      )}
    </div>
  )
}

export default function VenuePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile, updateProfile, user } = useAuth()
  const [checkInReward, setCheckInReward] = useState(null)
  const [showRequest, setShowRequest] = useState(false)
  const [requestCount, setRequestCount] = useState(0)
  const [newTip, setNewTip] = useState('')
  const [tips, setTips] = useState([])

  const { venue, loading } = useVenue(id)
  const { venues: allVenues } = useVenueIndex()
  const today   = new Date().toISOString().split('T')[0]
  const allEvents    = TORONTO_EVENTS.filter(e => e.venue_id === id)
  const todayEvents  = allEvents.filter(e => e.date === today)
  const upcomingEvents = allEvents.filter(e => e.date >= today && e.date !== today)
    .sort((a,b) => new Date(a.date) - new Date(b.date))

  // Nearby venues (same area, also have shows tonight)
  const nearbyWithShows = allVenues
    .filter(v => v.id !== id && TORONTO_EVENTS.some(e => e.venue_id === v.id && e.date === today))
    .slice(0, 4)

  // User's history at this venue
  const visitCount = profile?.venue_history?.[id] || 0
  const isRegular  = visitCount >= 3

  useEffect(() => {
getVenueHostingRequestCount(id).then(setRequestCount).catch(()=>{})
  }, [id])

  useEffect(() => {
    setTips(MOCK_TIPS[id] || ['Be the first to leave a tip!'])
  }, [id])

  const handleCheckIn = async () => {
    if (!user) return
    const pts = venuePoints(venue)
    const prevPoints = profile?.points || 0
    const prevEvents = profile?.total_events_attended || 0
    const venueHistory = { ...(profile?.venue_history || {}), [id]: visitCount + 1 }
    await updateProfile({ points: prevPoints + pts, total_events_attended: prevEvents + 1, venue_history: venueHistory })
    if (navigator.vibrate) navigator.vibrate([50, 30, 50])
    setCheckInReward({ venueName: venue.name, pts, prevPoints, prevEvents })
  }

  const handleAddTip = () => {
    if (!newTip.trim()) return
    setTips(t => [newTip.trim(), ...t])
    setNewTip('')
  }

  const openMaps = () => {
    const where = venue?.address || `${venue?.latitude},${venue?.longitude}`
    const query = encodeURIComponent(`${venue?.name} ${where}`)
    window.open(`https://maps.google.com/?q=${query}`, '_blank')
  }

  if (!venue) return (
    <div style={{ padding:'2rem', textAlign:'center' }}>
      <PageHeader title="Venue" />
      <p style={{ color:'rgba(255,255,255,0.4)', marginTop:'4rem' }}>{loading ? 'Loading venue' : 'Venue not found.'}</p>
    </div>
  )

  const genreColor = GENRE_COLORS[todayEvents[0]?.genre] || GENRE_COLORS.default

  return (
    <div className="page-enter" style={{ paddingBottom:'6rem', maxWidth:700, margin:'0 auto' }}>
      {/* Hosting Request Modal */}
      {showRequest && (
        <div style={{ position:'fixed', inset:0, zIndex:9999, background:'rgba(5,5,20,0.92)', backdropFilter:'blur(12px)', display:'flex', alignItems:'flex-end', justifyContent:'center' }} onClick={()=>setShowRequest(false)}>
          <div style={{ background:'rgba(10,10,30,0.98)', border:'1px solid rgba(34,211,238,0.2)', borderRadius:'2rem 2rem 0 0', width:'100%', maxWidth:480, maxHeight:'85vh', overflowY:'auto', boxShadow:'0 -8px 60px rgba(0,0,0,0.8)' }} onClick={e=>e.stopPropagation()}>
            <div style={{ width:40, height:4, borderRadius:999, background:'rgba(255,255,255,0.15)', margin:'16px auto 0' }}/>
            <HostingRequest venue={venue} onClose={()=>setShowRequest(false)} onSubmitted={()=>setTimeout(()=>setShowRequest(false),2500)} />
          </div>
        </div>
      )}

      {checkInReward && (
        <CheckInReward
          venueName={checkInReward.venueName}
          pointsEarned={checkInReward.pts}
          prevPoints={checkInReward.prevPoints}
          prevEvents={checkInReward.prevEvents}
          onDismiss={() => setCheckInReward(null)}
        />
      )}

      <PageHeader title={venue.name} subtitle={venue.venue_type?.replace('_',' ')} />

      {/* ── HERO BANNER ── */}
      <div style={{ position:'relative', height:160, background:`linear-gradient(135deg, ${genreColor}22, rgba(10,10,30,0.9))`, borderBottom:`1px solid ${genreColor}30`, display:'flex', alignItems:'flex-end', padding:'0 1rem 16px', overflow:'hidden' }}>
        {/* Background pattern */}
        <div style={{ position:'absolute', inset:0, opacity:0.04, backgroundImage:'repeating-linear-gradient(45deg,white 0,white 1px,transparent 0,transparent 50%)', backgroundSize:'20px 20px' }}/>
        <div>
          <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6 }}>
            <span style={{ fontSize:'2rem' }}>{VENUE_ICONS[venue.venue_type] || '🎵'}</span>
            <div>
              <h1 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.5rem', margin:0, lineHeight:1.1 }}>{venue.name}</h1>
              {venue.address && <p style={{ color:'rgba(255,255,255,0.45)', fontSize:'12px', margin:0 }}>📍 {venue.address}</p>}
            </div>
          </div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            {todayEvents.length > 0 && <span style={{ background:'rgba(251,191,36,0.2)', border:'1px solid rgba(251,191,36,0.4)', borderRadius:999, padding:'3px 10px', fontSize:'11px', fontWeight:700, color:'#fbbf24' }}>🔥 Live Tonight</span>}
            {isRegular && <span style={{ background:'rgba(34,211,238,0.15)', border:'1px solid rgba(34,211,238,0.3)', borderRadius:999, padding:'3px 10px', fontSize:'11px', fontWeight:700, color:'#22d3ee' }}>⭐ Regular</span>}
            {venue.age_restriction && <span style={{ background:'rgba(239,68,68,0.15)', border:'1px solid rgba(239,68,68,0.3)', borderRadius:999, padding:'3px 10px', fontSize:'11px', fontWeight:700, color:'#fca5a5' }}>{venue.age_restriction}</span>}
          </div>
        </div>
      </div>

      <div style={{ padding:'1rem' }}>

        {/* ── HOURS ── */}
        <HoursCard venue={venue} />

        {/* ── TONIGHT ── */}
        {todayEvents.length > 0 && (
          <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(34,211,238,0.2)', borderRadius:'1.25rem', padding:'1.25rem', marginBottom:14 }}>
            <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', margin:'0 0 14px' }}>TONIGHT</p>

            {todayEvents.map(e => (
              <div key={e.id} style={{ marginBottom:14 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                  <div>
                    <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.2rem', margin:'0 0 4px' }}>{e.artist_name}</h2>
                    <span style={{ background:`${GENRE_COLORS[e.genre]||'#22d3ee'}20`, border:`1px solid ${GENRE_COLORS[e.genre]||'#22d3ee'}40`, borderRadius:999, padding:'2px 10px', fontSize:'10px', fontWeight:700, color:GENRE_COLORS[e.genre]||'#22d3ee', textTransform:'capitalize' }}>
                      {e.genre?.replace('_',' ')}
                    </span>
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <p style={{ color: e.ticket_price===0 ? '#86efac' : '#fbbf24', fontWeight:900, fontSize:'1.1rem', margin:'0 0 2px', fontFamily:'Poppins,sans-serif' }}>
                      {e.ticket_price===0 ? 'Free' : `$${e.ticket_price}`}
                    </p>
                    {e.ticket_url && <a href={e.ticket_url} target="_blank" rel="noreferrer" style={{ fontSize:'10px', color:'#22d3ee', fontWeight:700, textDecoration:'none' }}>Get Tickets →</a>}
                  </div>
                </div>

                {/* Show details grid */}
                <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:8 }}>
                  <StatPill icon="🚪" label="DOORS"  value={e.doors_time || '7:30 PM'} />
                  <StatPill icon="🎵" label="SHOW"   value={e.start_time || '8:00 PM'} color="#a855f7" />
                  <StatPill icon="🎟️" label="COVER"  value={e.ticket_price===0 ? 'Free' : `$${e.ticket_price}`} color="#fbbf24" />
                  <StatPill icon="🔞" label="AGE"    value={venue.age_restriction || '19+'} color="#ef4444" />
                </div>

                {/* Spotify / social links */}
                {(e.spotify || e.instagram) && (
                  <div style={{ display:'flex', gap:8, marginTop:10 }}>
                    {e.spotify && <a href={e.spotify} target="_blank" rel="noreferrer" style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', background:'rgba(30,215,96,0.1)', border:'1px solid rgba(30,215,96,0.25)', borderRadius:'0.75rem', color:'#1ed760', fontWeight:700, fontSize:'12px', textDecoration:'none' }}>🎧 Spotify</a>}
                    {e.instagram && <a href={e.instagram} target="_blank" rel="noreferrer" style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', background:'rgba(225,48,108,0.1)', border:'1px solid rgba(225,48,108,0.25)', borderRadius:'0.75rem', color:'#e1306c', fontWeight:700, fontSize:'12px', textDecoration:'none' }}>📸 Instagram</a>}
                  </div>
                )}
              </div>
            ))}

            {/* Venue actions */}
            <div style={{ display:'flex', gap:8, marginBottom:10 }}>

              {/* Band request */}
              {user && (
                <button onClick={()=>setShowRequest(true)} style={{ flex:1, padding:'11px', background:'rgba(34,211,238,0.1)', border:'1px solid rgba(34,211,238,0.3)', borderRadius:'1rem', color:'#22d3ee', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>
                  🎸 Request to Play
                </button>
              )}
            </div>

            {/* Check In CTA */}
            <button
              onClick={handleCheckIn}
              style={{ width:'100%', padding:'14px', background:'linear-gradient(135deg,#a855f7,#ec4899)', border:'none', borderRadius:'1rem', color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', fontFamily:'Poppins,sans-serif', boxShadow:'0 8px 24px rgba(168,85,247,0.4)', display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}
            >
              📷 I'm Here — Check In · +{venuePoints(venue)} pts
            </button>
          </div>
        )}

        {/* ── YOUR HISTORY ── */}
        {visitCount > 0 && (
          <div style={{ background:'linear-gradient(135deg,rgba(34,211,238,0.08),rgba(59,130,246,0.06))', border:'1px solid rgba(34,211,238,0.2)', borderRadius:'1.25rem', padding:'12px 16px', marginBottom:14, display:'flex', alignItems:'center', gap:12 }}>
            <div style={{ width:44, height:44, borderRadius:'50%', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem', flexShrink:0 }}>
              {isRegular ? '⭐' : '🎵'}
            </div>
            <div>
              <p style={{ color:'white', fontWeight:800, margin:'0 0 2px', fontFamily:'Poppins,sans-serif' }}>
                {isRegular ? 'You\'re a regular here!' : `You've been here ${visitCount} time${visitCount!==1?'s':''}`}
              </p>
              <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>
                {isRegular ? 'Keep showing up to keep your regular status' : `${3-visitCount} more visit${3-visitCount!==1?'s':''} to become a regular`}
              </p>
            </div>
          </div>
        )}

        {/* ── WHO'S GOING ── */}
        <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1.25rem', padding:'1.25rem', marginBottom:14 }}>
          <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', margin:'0 0 12px' }}>WHO'S GOING TONIGHT</p>
          <div style={{ display:'flex', alignItems:'center', gap:12 }}>
            {/* Friend avatars placeholder */}
            <div style={{ display:'flex' }}>
              {['#22d3ee','#a855f7','#ec4899'].map((c,i) => (
                <div key={i} style={{ width:36, height:36, borderRadius:'50%', background:`linear-gradient(135deg,${c},${c}88)`, border:'2px solid #0a0a1e', marginLeft:i>0?-10:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1rem' }}>🎵</div>
              ))}
            </div>
            <div>
              <p style={{ color:'white', fontWeight:700, margin:0, fontSize:'13px' }}>12 BardFinder users going</p>
              <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'11px', margin:0 }}>Connect friends to see who specifically</p>
            </div>
          </div>
        </div>

        {/* ── UPCOMING SHOWS ── */}
        {upcomingEvents.length > 0 && (
          <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1.25rem', padding:'1.25rem', marginBottom:14 }}>
            <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', margin:'0 0 12px' }}>UPCOMING SHOWS</p>
            {upcomingEvents.slice(0,4).map(e => (
              <div key={e.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'9px 0', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                <div>
                  <p style={{ color:'white', fontWeight:700, margin:'0 0 2px', fontSize:'13px' }}>{e.artist_name}</p>
                  <p style={{ color:'rgba(255,255,255,0.35)', margin:0, fontSize:'11px' }}>
                    {(() => { try { return format(parseISO(e.date), 'EEE MMM d') } catch { return e.date } })()} · {e.start_time}
                  </p>
                </div>
                <span style={{ color: e.ticket_price===0 ? '#86efac' : '#fbbf24', fontWeight:700, fontSize:'13px' }}>
                  {e.ticket_price===0 ? '🆓' : `$${e.ticket_price}`}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* ── COMMUNITY TIPS ── */}
        <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1.25rem', padding:'1.25rem', marginBottom:14 }}>
          <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', margin:'0 0 12px' }}>COMMUNITY TIPS</p>
          <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:12 }}>
            {tips.map((tip, i) => (
              <div key={i} style={{ display:'flex', gap:10, padding:'10px 12px', background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:'0.75rem' }}>
                <span style={{ fontSize:'1rem', flexShrink:0 }}>💬</span>
                <p style={{ color:'rgba(255,255,255,0.65)', fontSize:'13px', margin:0, lineHeight:1.5 }}>{tip}</p>
              </div>
            ))}
          </div>
          {/* Add a tip */}
          <div style={{ display:'flex', gap:8 }}>
            <input
              value={newTip}
              onChange={e => setNewTip(e.target.value)}
              onKeyDown={e => e.key==='Enter' && handleAddTip()}
              placeholder="Share a tip for this venue..."
              maxLength={80}
              style={{ flex:1, padding:'9px 12px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'0.75rem', color:'white', fontSize:'13px', outline:'none', colorScheme:'dark' }}
            />
            <button onClick={handleAddTip} style={{ padding:'9px 14px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:'0.75rem', color:'white', fontWeight:700, fontSize:'12px', cursor:'pointer' }}>Post</button>
          </div>
        </div>

        {/* ── NEARBY TONIGHT ── */}
        {nearbyWithShows.length > 0 && (
          <div style={{ marginBottom:14 }}>
            <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', margin:'0 0 10px' }}>ALSO LIVE NEARBY TONIGHT</p>
            <div style={{ display:'flex', gap:10, overflowX:'auto', paddingBottom:4 }} className="no-scrollbar">
              {nearbyWithShows.map(v => {
                const show = TORONTO_EVENTS.find(e => e.venue_id===v.id && e.date===today)
                return (
                  <Link key={v.id} to={`/venue/${v.id}`} style={{ textDecoration:'none', flexShrink:0 }}>
                    <div style={{ width:160, background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1rem', padding:'12px', transition:'all 0.2s' }}>
                      <div style={{ fontSize:'1.4rem', marginBottom:6 }}>{VENUE_ICONS[v.venue_type]||'🎵'}</div>
                      <p style={{ color:'white', fontWeight:700, fontSize:'12px', margin:'0 0 2px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{v.name}</p>
                      {show && <p style={{ color:'#22d3ee', fontSize:'11px', margin:'0 0 4px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{show.artist_name}</p>}
                      <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'10px', margin:0 }}>{show?.start_time}</p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        )}

        {/* ── GET THERE ── */}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
          <button onClick={openMaps} style={{ padding:'13px', background:'rgba(10,10,30,0.9)', border:'1px solid rgba(34,211,238,0.2)', borderRadius:'1rem', color:'#22d3ee', fontWeight:700, fontSize:'13px', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
            🗺️ Get Directions
          </button>
          {venue.phone && (
            <a href={`tel:${venue.phone}`} style={{ padding:'13px', background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'1rem', color:'rgba(255,255,255,0.6)', fontWeight:700, fontSize:'13px', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:6, textDecoration:'none' }}>
              📞 Call Venue
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
