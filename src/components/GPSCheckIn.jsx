import React, { useState, useEffect } from 'react'
import { useAuth } from '../lib/AuthContext'
import { TORONTO_VENUES } from '../data/mockData'
import CheckInReward from './CheckInReward'
import { soundCheckIn } from '../lib/sounds'

const GEOFENCE_RADIUS_M = 100 // metres

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const dLat = (lat2-lat1) * Math.PI/180
  const dLon = (lon2-lon1) * Math.PI/180
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
}

export default function GPSCheckIn({ userLocation }) {
  const { profile, updateProfile, user } = useAuth()
  const [nearbyVenue, setNearbyVenue] = useState(null)
  const [dismissed, setDismissed] = useState([])
  const [checkInReward, setCheckInReward] = useState(null)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    if (!userLocation) return
    const [lat, lng] = userLocation

    // Find closest venue within radius
    let closest = null
    let closestDist = Infinity

    for (const venue of TORONTO_VENUES) {
      if (!venue.lat || !venue.lng) continue
      if (dismissed.includes(venue.id)) continue

      // Check if already checked in today
      const todayKey = new Date().toDateString()
      const lastCheckin = profile?.checkin_history?.[venue.id]
      if (lastCheckin === todayKey) continue

      const dist = getDistance(lat, lng, venue.lat, venue.lng)
      if (dist < GEOFENCE_RADIUS_M && dist < closestDist) {
        closest = venue
        closestDist = dist
      }
    }

    setNearbyVenue(closest)
  }, [userLocation, profile?.checkin_history])

  const handleCheckIn = async () => {
    if (!nearbyVenue || !user || checking) return
    setChecking(true)

    const pts = 10 // GPS = fewer points than QR scan
    const prevPoints = profile?.points || 0
    const prevEvents = profile?.total_events_attended || 0
    const todayKey = new Date().toDateString()

    await updateProfile({
      points: prevPoints + pts,
      total_events_attended: prevEvents + 1,
      venue_history: { ...(profile?.venue_history||{}), [nearbyVenue.id]: (profile?.venue_history?.[nearbyVenue.id]||0)+1 },
      checkin_history: { ...(profile?.checkin_history||{}), [nearbyVenue.id]: todayKey },
    })

    soundCheckIn()
    if (navigator.vibrate) navigator.vibrate([50,30,50])
    setCheckInReward({ venueName: nearbyVenue.name, pts, prevPoints, prevEvents })
    setNearbyVenue(null)
    setChecking(false)
  }

  const handleDismiss = () => {
    if (nearbyVenue) setDismissed(d => [...d, nearbyVenue.id])
    setNearbyVenue(null)
  }

  return (
    <>
      {nearbyVenue && !checkInReward && (
        <div style={{
          position:'absolute', bottom:160, left:12, right:12, zIndex:50,
          background:'rgba(8,8,24,0.97)',
          border:'1px solid rgba(34,211,238,0.4)',
          borderRadius:'1.5rem',
          padding:'16px',
          boxShadow:'0 8px 40px rgba(0,0,0,0.7), 0 0 0 1px rgba(34,211,238,0.1)',
          animation:'slide-up 0.4s cubic-bezier(0.22,1,0.36,1)',
        }}>
          <div style={{ display:'flex', alignItems:'center', gap:12 }}>
            <div style={{ width:48, height:48, borderRadius:'50%', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.5rem', flexShrink:0 }}>
              📍
            </div>
            <div style={{ flex:1 }}>
              <p style={{ color:'rgba(255,255,255,0.5)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 2px' }}>YOU'RE NEARBY</p>
              <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'15px', margin:'0 0 2px' }}>{nearbyVenue.name}</p>
              <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'11px', margin:0 }}>Tap to check in · +10 pts</p>
            </div>
          </div>
          <div style={{ display:'flex', gap:8, marginTop:12 }}>
            <button onClick={handleCheckIn} disabled={checking} style={{ flex:2, padding:'11px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:'1rem', color:'white', fontWeight:800, fontSize:'13px', cursor:'pointer', fontFamily:'Poppins,sans-serif', boxShadow:'0 4px 16px rgba(34,211,238,0.3)', opacity:checking?0.7:1 }}>
              {checking ? 'Checking in...' : '✓ Check In Here'}
            </button>
            <button onClick={handleDismiss} style={{ flex:1, padding:'11px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'1rem', color:'rgba(255,255,255,0.5)', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>
              Not now
            </button>
          </div>
          <style>{`@keyframes slide-up{from{transform:translateY(20px);opacity:0}to{transform:translateY(0);opacity:1}}`}</style>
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
    </>
  )
}
