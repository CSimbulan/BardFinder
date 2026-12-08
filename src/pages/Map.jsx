import React, { useState, useEffect, useRef, useMemo } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import { MarkerClusterGroup } from 'leaflet.markercluster'
import { useAuth } from '../lib/AuthContext'
import { TORONTO_EVENTS } from '../data/mockData'
import { useVenueLookup, useVenue, useOpenStatus, venuePoints } from '../lib/venues'
import { db } from '../lib/firebase'
import { collection, query, where, onSnapshot } from 'firebase/firestore'
import UserAvatarMarker from '../components/map/UserAvatarMarker'
import QRScanner from '../components/map/QRScanner'
import CheckInReward from '../components/CheckInReward'
import BuskerPost from '../components/BuskerPost'
import BuskerMarker from '../components/map/BuskerMarker'
import GPSCheckIn from '../components/GPSCheckIn'
import { Link, useNavigate } from 'react-router-dom'
import L from 'leaflet'

// ── Venue type icons ─────────────────────────────────────
const VENUE_ICONS = {
  bar:           { dance: '🍺', pin: '🎵' },
  pub:           { dance: '🍻', pin: '🎵' },
  club:          { dance: '🌃', pin: '🎵' },
  music_venue:   { dance: '🎸', pin: '🎵' },
  concert_hall:  { dance: '🏛️', pin: '🎵' },
  restaurant:    { dance: '🍽️', pin: '🎵' },
  outdoor_space: { dance: '🌳', pin: '🎵' },
  cafe:          { dance: '☕', pin: '🎵' },
  theater:       { dance: '🎭', pin: '🎵' },
  other:         { dance: '🎶', pin: '🎵' },
}


// ── Map controls ─────────────────────────────────────────
function RotationHandler({ setBearing }) {
  const map = useMap()
  useEffect(() => {
    let startAngle = null, startBearing = 0, currentBearing = 0
    const angle = (t) => Math.atan2(t[1].clientY - t[0].clientY, t[1].clientX - t[0].clientX) * 180 / Math.PI
    const onTouchStart = (e) => { if (e.touches.length === 2) { startAngle = angle(e.touches); startBearing = currentBearing } }
    const onTouchMove = (e) => {
      if (e.touches.length !== 2 || startAngle === null) return
      currentBearing = (startBearing + angle(e.touches) - startAngle) % 360
      setBearing(currentBearing)
      const pane = map.getContainer().querySelector('.leaflet-map-pane')
      if (pane) { const t = pane.style.transform.replace(/rotate\([^)]*\)\s*/g,''); pane.style.transform = `${t} rotate(${currentBearing}deg)`; pane.style.transformOrigin = 'center center' }
    }
    const onTouchEnd = () => { startAngle = null }
    const c = map.getContainer()
    c.addEventListener('touchstart', onTouchStart, { passive: true })
    c.addEventListener('touchmove', onTouchMove, { passive: true })
    c.addEventListener('touchend', onTouchEnd)
    return () => { c.removeEventListener('touchstart', onTouchStart); c.removeEventListener('touchmove', onTouchMove); c.removeEventListener('touchend', onTouchEnd) }
  }, [map, setBearing])
  return null
}

function ResetControl({ userLocation, onReset, setBearing }) {
  const map = useMap()
  useEffect(() => {
    onReset.current = () => {
      setBearing(0)
      const pane = map.getContainer().querySelector('.leaflet-map-pane')
      if (pane) pane.style.transform = pane.style.transform.replace(/rotate\([^)]*\)\s*/g,'')
      map.setView(userLocation, 15, { animate: true })
    }
  }, [map, userLocation, onReset, setBearing])
  return null
}

function OverviewControl({ onOverview }) {
  const map = useMap()
  useEffect(() => {
    onOverview.current = (enable) => {
      if (enable) map.setView([43.6650, -79.3900], 12, { animate: true })
      else map.setView([43.6532, -79.3832], 15, { animate: true })
    }
  }, [map, onOverview])
  return null
}

// ── Venue markers + clustering ────────────────────────────
// Animations shared by every marker (kept out of each marker's HTML so 700+ pins stay light).
const MARKER_CSS = `
  @keyframes venue-dance { 0%{transform:translateY(0) rotate(-8deg) scale(1);} 100%{transform:translateY(-6px) rotate(8deg) scale(1.1);} }
  @keyframes marker-bounce { 0%{transform:rotate(-45deg) translateY(0);} 100%{transform:rotate(-45deg) translateY(-4px);} }
  @keyframes note-fly1 { 0%{transform:translateY(0);opacity:0.9;} 100%{transform:translateY(-20px);opacity:0;} }
  @keyframes note-fly2 { 0%{transform:translateY(0);opacity:0.9;} 100%{transform:translateY(-24px);opacity:0;} }
  @keyframes cluster-pulse {
    0%,100% { box-shadow: 0 4px 16px rgba(0,0,0,0.4), 0 0 0 4px rgba(251,191,36,0.3); }
    50% { box-shadow: 0 4px 16px rgba(0,0,0,0.4), 0 0 0 8px rgba(251,191,36,0.15); }
  }
`

function venueIcon(venue, hasEvents) {
  const icons = VENUE_ICONS[venue.venue_type] || { dance: '🏠', pin: '🎵' }
  return L.divIcon({
    html: `
      <div style="position:relative;width:52px;height:60px;display:flex;flex-direction:column;align-items:center;cursor:pointer;">
        ${hasEvents ? `
          <div style="font-size:1.6rem;animation:venue-dance 0.5s ease-in-out infinite alternate;filter:drop-shadow(0 0 8px rgba(251,191,36,0.9));position:relative;z-index:2;">${icons.dance}</div>
          <div style="position:absolute;top:-6px;left:2px;font-size:0.6rem;animation:note-fly1 1s ease-in-out infinite;opacity:0.9;">🎵</div>
          <div style="position:absolute;top:-8px;right:2px;font-size:0.55rem;animation:note-fly2 1.2s ease-in-out infinite 0.3s;opacity:0.9;">🎶</div>
        ` : `
          <div style="font-size:1.4rem;opacity:0.7;">${icons.dance}</div>
        `}
        <div style="width:40px;height:40px;background:${hasEvents ? 'linear-gradient(135deg,#f59e0b,#ef4444)' : 'linear-gradient(135deg,#8b5cf6,#ec4899)'};border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 4px 12px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;${hasEvents ? 'animation:marker-bounce 0.5s ease-in-out infinite alternate;' : ''}">
          <span style="transform:rotate(45deg);font-size:1.1rem;">🎵</span>
        </div>
        <div style="width:28px;height:5px;background:rgba(0,0,0,0.15);border-radius:50%;margin-top:2px;"></div>
      </div>
    `,
    className: '',
    iconSize: [52, 60],
    iconAnchor: [26, 60],
  })
}

function clusterIcon(cluster) {
  const hasAnyEvents = cluster.getAllChildMarkers().some(m => m.options.hasEvents)
  return L.divIcon({
    html: `
      <div style="width:54px;height:54px;background:${hasAnyEvents ? 'linear-gradient(135deg,#f59e0b,#ef4444)' : 'linear-gradient(135deg,#8b5cf6,#6d28d9)'};border-radius:50%;border:3px solid white;box-shadow:0 4px 16px rgba(0,0,0,0.4), 0 0 0 4px ${hasAnyEvents ? 'rgba(251,191,36,0.3)' : 'rgba(139,92,246,0.3)'};display:flex;align-items:center;justify-content:center;flex-direction:column;cursor:pointer;${hasAnyEvents ? 'animation:cluster-pulse 1.5s ease-in-out infinite;' : ''}">
        <span style="font-size:1.1rem;font-weight:900;color:white;line-height:1;">${cluster.getChildCount()}</span>
        <span style="font-size:0.5rem;color:rgba(255,255,255,0.8);font-weight:700;letter-spacing:0.05em;">VENUES</span>
      </div>
    `,
    className: '',
    iconSize: [54, 54],
    iconAnchor: [27, 27],
  })
}

function ClusterLayer({ venues, events, onVenueSelect }) {
  const map = useMap()
  const groupRef = useRef(null)
  const onSelectRef = useRef(onVenueSelect)
  onSelectRef.current = onVenueSelect

  // One cluster group for the life of the map; nearby pins merge into a count bubble until zoom 16.
  useEffect(() => {
    const group = new MarkerClusterGroup({
      iconCreateFunction: clusterIcon,
      showCoverageOnHover: false,
      maxClusterRadius: 50,
      disableClusteringAtZoom: 16,
      chunkedLoading: true,
    })
    map.addLayer(group)
    groupRef.current = group
    return () => {
      map.removeLayer(group)
      groupRef.current = null
    }
  }, [map])

  useEffect(() => {
    const group = groupRef.current
    if (!group) return
    const today = new Date().toISOString().split('T')[0]
    const liveToday = new Set(events.filter(e => e.date === today).map(e => e.venue_id))
    const markers = venues.map(venue => {
      const hasEvents = liveToday.has(venue.id)
      const marker = L.marker([venue.latitude, venue.longitude], { icon: venueIcon(venue, hasEvents), hasEvents, title: venue.name })
      marker.on('click', () => onSelectRef.current(venue))
      return marker
    })
    group.clearLayers()
    group.addLayers(markers)
  }, [venues, events])

  return <style>{MARKER_CSS}</style>
}

// ── Bottom Sheet ──────────────────────────────────────────
// "Open now · closes 2 AM" line, plus the week's hours when the sheet is expanded.
function VenueHours({ venue, expanded }) {
  const status = useOpenStatus(venue)
  const hasHours = !!(venue.hours_override || venue.opening_hours)
  if (!hasHours || !status) {
    return <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'11px', margin:'2px 0 0' }}>🕐 {hasHours ? 'Checking hours…' : 'Hours not listed'}</p>
  }
  const color = status.unknown ? '#fbbf24' : status.isOpen ? '#86efac' : '#fca5a5'
  return (
    <div style={{ marginTop:2 }}>
      <p style={{ color, fontSize:'12px', fontWeight:700, margin:0 }}>🕐 {status.label}</p>
      {expanded && (
        <div style={{ marginTop:6, display:'grid', gridTemplateColumns:'auto 1fr', columnGap:12, rowGap:2 }}>
          {status.weekly.map(d => (
            <React.Fragment key={d.day}>
              <span style={{ color: d.isToday ? 'white' : 'rgba(255,255,255,0.4)', fontSize:'11px', fontWeight: d.isToday ? 800 : 600 }}>{d.day}</span>
              <span style={{ color: d.isToday ? 'white' : 'rgba(255,255,255,0.4)', fontSize:'11px', fontWeight: d.isToday ? 800 : 400 }}>{d.text}</span>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  )
}

function BottomSheet({ venue: summary, events, onClose, onCheckIn }) {
  const navigate = useNavigate()
  // The map only has a summary of each venue; load the full details (address, phone, offers…).
  const { venue: details } = useVenue(summary.id)
  const venue = { ...summary, ...(details || {}) }
  const today = new Date().toISOString().split('T')[0]
  const venueEvents = events.filter(e => e.venue_id === venue.id)
  const todayEvents = venueEvents.filter(e => e.date === today)
  const upcomingEvents = venueEvents.filter(e => e.date >= today)

  // Drag state — three snaps: collapsed (42vh), default (55vh), expanded (88vh)
  const SNAPS = [42, 55, 88]
  const [snapIndex, setSnapIndex] = React.useState(1)
  const [dragY, setDragY] = React.useState(null)
  const [currentH, setCurrentH] = React.useState(SNAPS[1])
  const dragStartY = React.useRef(null)
  const dragStartH = React.useRef(null)
  const sheetRef = React.useRef(null)

  const height = dragY !== null ? currentH : SNAPS[snapIndex]
  const expanded = snapIndex === 2

  const onDragStart = (clientY) => {
    dragStartY.current = clientY
    dragStartH.current = SNAPS[snapIndex]
    setDragY(clientY)
  }

  const onDragMove = (clientY) => {
    if (dragStartY.current === null) return
    const delta = dragStartY.current - clientY // positive = dragging up
    const newH = Math.min(92, Math.max(20, dragStartH.current + (delta / window.innerHeight) * 100))
    setCurrentH(newH)
    setDragY(clientY)
  }

  const onDragEnd = () => {
    if (dragStartY.current === null) return
    // Snap to nearest
    const distances = SNAPS.map((s, i) => ({ i, d: Math.abs(s - currentH) }))
    const nearest = distances.sort((a, b) => a.d - b.d)[0]
    if (nearest.i === 0 && currentH < 30) { onClose(); return }
    setSnapIndex(nearest.i)
    setDragY(null)
    dragStartY.current = null
  }

  // Touch handlers
  const onTouchStart = (e) => onDragStart(e.touches[0].clientY)
  const onTouchMove = (e) => onDragMove(e.touches[0].clientY)
  const onTouchEnd = () => onDragEnd()

  // Mouse handlers (for desktop)
  const onMouseDown = (e) => { e.preventDefault(); onDragStart(e.clientY) }
  React.useEffect(() => {
    if (dragY === null) return
    const move = (e) => onDragMove(e.clientY)
    const up = () => onDragEnd()
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up) }
  }, [dragY, currentH])

  return (
    <>
      {/* Backdrop — dim when expanded */}
      <div
        onClick={onClose}
        style={{
          position:'fixed', inset:0, zIndex:40,
          background: expanded ? 'rgba(0,0,0,0.4)' : 'transparent',
          transition: 'background 0.3s',
        }}
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        style={{
          position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50,
          background: 'rgba(8,8,28,0.98)',
          backdropFilter: 'blur(24px)',
          borderRadius: '1.75rem 1.75rem 0 0',
          border: '1px solid rgba(34,211,238,0.2)',
          borderBottom: 'none',
          height: `${height}vh`,
          transition: dragY !== null ? 'none' : 'height 0.35s cubic-bezier(0.22,1,0.36,1)',
          overflowY: expanded ? 'auto' : 'hidden',
          boxShadow: '0 -8px 60px rgba(0,0,0,0.7), 0 -1px 0 rgba(34,211,238,0.12)',
          animation: 'slideUp 0.35s cubic-bezier(0.22,1,0.36,1)',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {/* Drag handle area — touch/mouse here to drag */}
        <div
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onMouseDown={onMouseDown}
          style={{
            padding: '14px 0 10px',
            cursor: 'row-resize',
            flexShrink: 0,
            userSelect: 'none',
            display: 'flex', flexDirection:'column', alignItems:'center', gap:6,
          }}
        >
          {/* Handle pill */}
          <div style={{
            width: dragY !== null ? 56 : 40,
            height: 5, borderRadius: 999,
            background: dragY !== null ? 'rgba(34,211,238,0.6)' : 'rgba(255,255,255,0.2)',
            transition: 'all 0.2s',
          }} />
          {/* Snap hint arrow */}
          <div style={{ fontSize:'10px', color:'rgba(255,255,255,0.2)', letterSpacing:'0.05em', fontWeight:700 }}>
            {expanded ? '▼ drag to close' : '▲ drag for more'}
          </div>
        </div>

        {/* Scrollable content */}
        <div style={{ padding:'0 20px 2rem', overflowY: 'auto', flex:1 }}>

          {/* Venue header */}
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
            <div style={{ flex:1 }}>
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6 }}>
                <div style={{ width:48, height:48, borderRadius:'14px', background:'linear-gradient(135deg,rgba(34,211,238,0.15),rgba(59,130,246,0.15))', border:'1px solid rgba(34,211,238,0.2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.6rem', flexShrink:0 }}>
                  {VENUE_ICONS[venue.venue_type]?.dance || '🎵'}
                </div>
                <div>
                  <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.3rem', margin:'0 0 4px', lineHeight:1.1 }}>{venue.name}</h2>
                  <span style={{ background:'rgba(34,211,238,0.1)', border:'1px solid rgba(34,211,238,0.2)', borderRadius:999, padding:'2px 10px', fontSize:'10px', color:'#22d3ee', fontWeight:700, textTransform:'capitalize' }}>
                    {venue.venue_type?.replace('_',' ')}
                  </span>
                </div>
              </div>
              {venue.address && <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:'0 0 2px' }}>📍 {venue.address}</p>}
              {venue.phone && <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'11px', margin:0 }}>📞 <a href={`tel:${venue.phone}`} style={{ color:'inherit' }}>{venue.phone}</a></p>}
              <VenueHours venue={venue} expanded={expanded} />
            </div>
            <button onClick={onClose} style={{ background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'50%', width:34, height:34, color:'rgba(255,255,255,0.5)', cursor:'pointer', fontSize:'1rem', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
          </div>

          {/* Action buttons — always visible */}
          <div style={{ display:'flex', gap:10, marginBottom:14 }}>
            <button onClick={onCheckIn} style={{ flex:1, padding:'13px 10px', background:'linear-gradient(135deg,#a855f7,#ec4899)', border:'none', borderRadius:'1rem', color:'white', fontWeight:800, fontSize:'13px', cursor:'pointer', boxShadow:'0 4px 20px rgba(168,85,247,0.4)', display:'flex', alignItems:'center', justifyContent:'center', gap:6, fontFamily:'Poppins,sans-serif' }}>
              📷 Check In · +{venuePoints(venue)} pts
            </button>
            <button onClick={() => navigate(`/venue/${venue.id}`)} style={{ flex:1, padding:'13px 10px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:'1rem', color:'white', fontWeight:800, fontSize:'13px', cursor:'pointer', boxShadow:'0 4px 20px rgba(34,211,238,0.3)', fontFamily:'Poppins,sans-serif' }}>
              🎵 View Venue
            </button>
          </div>

          {/* Live tonight badge */}
          {todayEvents.length > 0 && (
            <div style={{ background:'linear-gradient(135deg,rgba(251,191,36,0.12),rgba(245,158,11,0.08))', border:'1px solid rgba(251,191,36,0.25)', borderRadius:'1rem', padding:'10px 14px', marginBottom:14, display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:36, height:36, borderRadius:'50%', background:'rgba(251,191,36,0.2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.1rem', flexShrink:0 }}>🎵</div>
              <div>
                <p style={{ color:'#fbbf24', fontWeight:800, margin:'0 0 2px', fontSize:'11px', letterSpacing:'0.08em' }}>LIVE TONIGHT</p>
                <p style={{ color:'rgba(255,255,255,0.7)', margin:0, fontSize:'13px', fontWeight:600 }}>
                  {todayEvents.map(e => e.artist_name).join(', ')}
                </p>
              </div>
            </div>
          )}

          {/* Tonight's shows */}
          {todayEvents.length > 0 && (
            <div style={{ marginBottom:16 }}>
              <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', marginBottom:8 }}>TONIGHT'S SHOWS</p>
              {todayEvents.map(e => (
                <div key={e.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                  <div>
                    <p style={{ color:'white', fontWeight:700, margin:0, fontSize:'14px' }}>{e.artist_name}</p>
                    <p style={{ color:'rgba(255,255,255,0.4)', margin:0, fontSize:'11px' }}>{e.start_time} · {e.genre?.replace('_',' ')}</p>
                  </div>
                  <span style={{ color: e.ticket_price === 0 ? '#86efac' : '#fbbf24', fontWeight:800, fontSize:'14px' }}>
                    {e.ticket_price === 0 ? '🆓 Free' : `$${e.ticket_price}`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Expanded: upcoming shows */}
          {expanded && upcomingEvents.filter(e => e.date !== today).length > 0 && (
            <div style={{ marginBottom:16 }}>
              <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', marginBottom:8 }}>UPCOMING SHOWS</p>
              {upcomingEvents.filter(e => e.date !== today).slice(0,5).map(e => (
                <div key={e.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'9px 0', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                  <div>
                    <p style={{ color:'white', fontWeight:700, margin:0, fontSize:'13px' }}>{e.artist_name}</p>
                    <p style={{ color:'rgba(255,255,255,0.35)', margin:0, fontSize:'11px' }}>{e.date} · {e.start_time}</p>
                  </div>
                  <span style={{ color:'rgba(255,255,255,0.5)', fontWeight:700, fontSize:'12px' }}>
                    {e.ticket_price === 0 ? '🆓' : `$${e.ticket_price}`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Expanded: full concert details for tonight */}
          {expanded && todayEvents.map(e => (
            <div key={`detail-${e.id}`} style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1rem', padding:'14px', marginBottom:12 }}>
              <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', marginBottom:10 }}>TONIGHT'S SHOW DETAILS</p>

              {/* Artist */}
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
                <div style={{ width:44, height:44, borderRadius:'50%', background:'linear-gradient(135deg,#a855f7,#ec4899)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem', flexShrink:0 }}>🎤</div>
                <div>
                  <p style={{ color:'white', fontWeight:800, margin:0, fontSize:'15px', fontFamily:'Poppins,sans-serif' }}>{e.artist_name}</p>
                  <p style={{ color:'rgba(255,255,255,0.4)', margin:0, fontSize:'11px', textTransform:'capitalize' }}>{e.genre?.replace('_',' ')}</p>
                </div>
              </div>

              {/* Show info grid */}
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:12 }}>
                {[
                  ['🕐 Doors', e.doors_time || 'TBA'],
                  ['🎵 Show', e.start_time || 'TBA'],
                  ['🎟️ Tickets', e.ticket_price === 0 ? 'Free' : `$${e.ticket_price}`],
                  ['🎭 Genre', e.genre?.replace('_',' ') || 'Live Music'],
                ].map(([label, val]) => (
                  <div key={label} style={{ background:'rgba(255,255,255,0.04)', borderRadius:'0.75rem', padding:'8px 10px' }}>
                    <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, margin:'0 0 3px' }}>{label}</p>
                    <p style={{ color:'white', fontWeight:700, fontSize:'13px', margin:0, textTransform:'capitalize' }}>{val}</p>
                  </div>
                ))}
              </div>

              {/* Ticket / music links */}
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {e.ticket_url && (
                  <a href={e.ticket_url} target="_blank" rel="noreferrer" style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'10px', background:'rgba(251,191,36,0.1)', border:'1px solid rgba(251,191,36,0.25)', borderRadius:'0.75rem', color:'#fbbf24', fontWeight:700, fontSize:'12px', textDecoration:'none' }}>
                    🎟️ Buy Tickets
                  </a>
                )}
                {e.spotify && (
                  <a href={e.spotify} target="_blank" rel="noreferrer" style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'10px', background:'rgba(30,215,96,0.1)', border:'1px solid rgba(30,215,96,0.25)', borderRadius:'0.75rem', color:'#1ed760', fontWeight:700, fontSize:'12px', textDecoration:'none' }}>
                    🎧 Listen on Spotify
                  </a>
                )}
                {e.instagram && (
                  <a href={e.instagram} target="_blank" rel="noreferrer" style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'10px', background:'rgba(225,48,108,0.1)', border:'1px solid rgba(225,48,108,0.25)', borderRadius:'0.75rem', color:'#e1306c', fontWeight:700, fontSize:'12px', textDecoration:'none' }}>
                    📸 Artist Instagram
                  </a>
                )}
              </div>
            </div>
          ))}

          {/* Supporter offer */}
          {venue.special_offers && (
            <div style={{ background:'rgba(34,197,94,0.08)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:'0.75rem', padding:'10px 14px', marginBottom:14 }}>
              <p style={{ color:'#86efac', fontWeight:700, fontSize:'12px', margin:0 }}>🎁 {venue.special_offers}</p>
            </div>
          )}

          {/* Website */}
          {venue.website && (
            <a href={venue.website} target="_blank" rel="noreferrer" style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'11px', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'0.75rem', color:'rgba(255,255,255,0.5)', fontWeight:700, fontSize:'12px', textDecoration:'none' }}>
              🌐 Visit Website →
            </a>
          )}

          {/* Expanded: points info */}
          {expanded && (
            <div style={{ marginTop:16, padding:'12px 14px', background:'rgba(34,211,238,0.06)', border:'1px solid rgba(34,211,238,0.12)', borderRadius:'0.75rem' }}>
              <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:'0 0 6px' }}>CHECK-IN POINTS</p>
              <p style={{ color:'#22d3ee', fontWeight:800, fontSize:'1.2rem', margin:0, fontFamily:'Poppins,sans-serif' }}>+{venuePoints(venue)} pts</p>
              <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'11px', margin:'2px 0 0' }}>Scan the QR code at this venue to earn</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
    </>
  )
}

// ── FAB button ────────────────────────────────────────────
const FAB = ({ onClick, children, color, glow, size = 48, style = {} }) => (
  <button onClick={onClick} style={{
    width: size, height: size, borderRadius: '50%',
    background: color || 'rgba(15,15,40,0.85)',
    border: '2px solid rgba(255,255,255,0.15)',
    backdropFilter: 'blur(8px)',
    boxShadow: glow ? `0 0 0 1px rgba(255,255,255,0.1), 0 4px 20px ${glow}` : '0 4px 16px rgba(0,0,0,0.4)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'pointer', fontSize: size * 0.38, transition: 'all 0.2s',
    ...style,
  }}>
    {children}
  </button>
)

// ── Main Map Page ─────────────────────────────────────────
export default function MapPage() {
  const { profile, updateProfile, user } = useAuth()
  const [userLocation, setUserLocation] = useState([43.6532, -79.3832])
  // False until the device gives a real position (the default above is City Hall).
  const [hasGpsFix, setHasGpsFix] = useState(false)
  const [bearing, setBearing] = useState(0)
  const [showQR, setShowQR] = useState(false)
  const [checkInReward, setCheckInReward] = useState(null)
  const [showBuskerPost, setShowBuskerPost] = useState(false)
  const [buskers, setBuskers] = useState([])
  const [showBuskers, setShowBuskers] = useState(true)
  const [selectedGenres, setSelectedGenres] = useState([])
  const [showGenres, setShowGenres] = useState(false)
  const [showEvents, setShowEvents] = useState(false)
  const [isOverview, setIsOverview] = useState(false)
  const [selectedVenue, setSelectedVenue] = useState(null)
  const { venues: allVenues, venueMap } = useVenueLookup()
  const resetRef = useRef(null)
  const overviewRef = useRef(null)

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      p => { setUserLocation([p.coords.latitude, p.coords.longitude]); setHasGpsFix(true) },
      () => {}
    )
  }, [])

  // Live busker feed
  useEffect(() => {
    const now = new Date()
    const q = query(collection(db, 'buskers'), where('active', '==', true))
    const unsub = onSnapshot(q, snap => {
      const live = snap.docs
        .map(d => ({ id:d.id, ...d.data() }))
        .filter(b => b.expires_at?.toDate ? b.expires_at.toDate() > now : true)
      setBuskers(live)
    })
    return () => unsub()
  }, [])

  const toggleOverview = () => {
    const next = !isOverview
    setIsOverview(next)
    overviewRef.current?.(next)
  }

  const today = new Date().toISOString().split('T')[0]
  const todayEvents = TORONTO_EVENTS.filter(e => e.date === today)

  const genreKey = selectedGenres.join(',')
  const filteredVenues = useMemo(() => (
    selectedGenres.length === 0
      ? allVenues
      : allVenues.filter(v => todayEvents.some(e => e.venue_id === v.id && selectedGenres.includes(e.genre)))
  ), [allVenues, genreKey, today])

  const allGenres = [...new Set(TORONTO_EVENTS.map(e => e.genre))]

  const handleVenueSelect = (venue) => {
    setSelectedVenue(venue)
    setShowQR(false)
  }

  const handleCheckIn = () => {
    setSelectedVenue(null)
    setShowQR(true)
  }

  const handleQRScan = async (data) => {
    setShowQR(false)
    const match = data.match(/bardfinder:venue:(\w+)/) || data.match(/gigfinder:venue:(\w+)/)
    if (!match) return
    const venue = venueMap[match[1]]
    if (!venue) return
    const pts = venuePoints(venue)
    const prevPoints = profile?.points || 0
    const prevEvents = profile?.total_events_attended || 0
    if (user) await updateProfile({
      points: prevPoints + pts,
      total_events_attended: prevEvents + 1,
    })
    if (navigator.vibrate) navigator.vibrate([50, 30, 50])
    setCheckInReward({ venueName: venue.name, pts, prevPoints, prevEvents })
  }

  return (
    <div style={{ position: 'relative', height: '100vh', overflow: 'hidden', background: '#0a0a1e' }}>
      {showQR && <QRScanner onScan={handleQRScan} onClose={() => setShowQR(false)} />}
      <GPSCheckIn userLocation={hasGpsFix ? userLocation : null} />
      {showBuskerPost && <BuskerPost userLocation={userLocation} onClose={() => setShowBuskerPost(false)} onPosted={() => setShowBuskerPost(false)} />}
      {checkInReward && (
        <CheckInReward
          venueName={checkInReward.venueName}
          pointsEarned={checkInReward.pts}
          prevPoints={checkInReward.prevPoints}
          prevEvents={checkInReward.prevEvents}
          onDismiss={() => setCheckInReward(null)}
        />
      )}

      {/* Selected venue bottom sheet */}
      {selectedVenue && (
        <BottomSheet
          venue={selectedVenue}
          events={TORONTO_EVENTS}
          onClose={() => setSelectedVenue(null)}
          onCheckIn={handleCheckIn}
        />
      )}

      {/* Full screen map */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
        <MapContainer center={userLocation} zoom={15} style={{ height: '100%', width: '100%' }} zoomControl={false} attributionControl={false}>
          <TileLayer url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png" />
          <RotationHandler setBearing={setBearing} />
          <ResetControl userLocation={userLocation} onReset={resetRef} setBearing={setBearing} />
          <OverviewControl onOverview={overviewRef} />
          <UserAvatarMarker position={userLocation} profile={profile} />
          {buskers.map(b => <BuskerMarker key={b.id} busker={b} />)}
          <ClusterLayer
            venues={filteredVenues}
            events={TORONTO_EVENTS}
            onVenueSelect={handleVenueSelect}
          />
        </MapContainer>
      </div>

      {/* Vignette */}
      <div style={{ position:'absolute', inset:0, zIndex:5, pointerEvents:'none', background:'radial-gradient(ellipse at center, transparent 50%, rgba(10,10,30,0.6) 100%)' }} />
      <div style={{ position:'absolute', top:0, left:0, right:0, height:140, zIndex:5, pointerEvents:'none', background:'linear-gradient(180deg, rgba(10,10,30,0.7) 0%, transparent 100%)' }} />
      <div style={{ position:'absolute', bottom:0, left:0, right:0, height:180, zIndex:5, pointerEvents:'none', background:'linear-gradient(0deg, rgba(10,10,30,1) 0%, rgba(10,10,30,0.5) 50%, transparent 100%)' }} />

      {/* Player HUD top left */}
      <div style={{ position:'absolute', top:16, left:16, zIndex:20 }}>
        <div style={{ background:'rgba(10,10,30,0.85)', backdropFilter:'blur(12px)', border:'1px solid rgba(34,211,238,0.3)', borderRadius:'1.25rem', padding:'10px 14px', display:'flex', alignItems:'center', gap:10, boxShadow:'0 0 0 1px rgba(34,211,238,0.1), 0 8px 32px rgba(0,0,0,0.5)', maxWidth:'55vw' }}>
          <div style={{ width:44, height:44, borderRadius:'50%', background:'linear-gradient(135deg,#1e3a5f,#1e40af)', border:'2px solid rgba(34,211,238,0.5)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.4rem', flexShrink:0, position:'relative', boxShadow:'0 0 12px rgba(34,211,238,0.3)' }}>
            🎵
            <div style={{ position:'absolute', top:-4, right:-4, width:18, height:18, background:'linear-gradient(135deg,#fbbf24,#f59e0b)', borderRadius:'50%', border:'2px solid rgba(10,10,30,0.9)', fontSize:'9px', fontWeight:800, color:'white', display:'flex', alignItems:'center', justifyContent:'center' }}>
              {profile?.level || 1}
            </div>
          </div>
          <div>
            <div style={{ fontWeight:800, fontSize:'0.9rem', color:'white', fontFamily:'Poppins,sans-serif', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth:120 }}>
              {profile?.username || 'Music Fan'}
            </div>
            <div style={{ display:'flex', gap:6, alignItems:'center', marginTop:3 }}>
              <div style={{ background:'linear-gradient(90deg,#fbbf24,#f59e0b)', borderRadius:999, padding:'1px 8px', fontSize:'10px', fontWeight:700, color:'white' }}>⭐ {profile?.points || 0}</div>
              <div style={{ background:'rgba(168,85,247,0.3)', border:'1px solid rgba(168,85,247,0.5)', borderRadius:999, padding:'1px 8px', fontSize:'10px', fontWeight:700, color:'#d8b4fe' }}>💎 {profile?.coins || 0}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Toronto badge */}
      <div style={{ position:'absolute', top:16, left:'50%', transform:'translateX(-50%)', background:'rgba(10,10,30,0.8)', backdropFilter:'blur(8px)', color:'rgba(255,255,255,0.6)', borderRadius:999, padding:'4px 14px', fontSize:'10px', fontWeight:700, border:'1px solid rgba(255,255,255,0.1)', zIndex:20, whiteSpace:'nowrap', letterSpacing:'0.1em' }}>
        📍 TORONTO · MORE CITIES SOON
      </div>

      {/* Map data credits (required by the OpenStreetMap licence and Stadia Maps) */}
      <div style={{ position:'absolute', top:130, right:12, zIndex:20, textAlign:'right', fontSize:'9px', lineHeight:1.4, color:'rgba(255,255,255,0.4)', textShadow:'0 1px 2px rgba(0,0,0,0.8)' }}>
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" style={{ color:'inherit' }}>OpenStreetMap</a><br />
        © <a href="https://stadiamaps.com/" target="_blank" rel="noreferrer" style={{ color:'inherit' }}>Stadia Maps</a>
      </div>

      {/* Top right FABs */}
      <div style={{ position:'absolute', top:16, right:16, zIndex:20, display:'flex', flexDirection:'column', gap:10 }}>
        <FAB onClick={() => resetRef.current?.()} glow="rgba(34,211,238,0.4)" size={48}>
          <svg width="26" height="26" viewBox="0 0 32 32" style={{ transform:`rotate(${-bearing}deg)`, transition:'transform 0.15s' }}>
            <circle cx="16" cy="16" r="14" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
            <polygon points="16,3 18.5,16 16,13 13.5,16" fill="#ef4444" />
            <polygon points="16,29 18.5,16 16,19 13.5,16" fill="rgba(255,255,255,0.4)" />
            <text x="16" y="10" textAnchor="middle" fontSize="5" fill="#ef4444" fontWeight="bold" fontFamily="sans-serif">N</text>
          </svg>
        </FAB>
        <FAB onClick={() => resetRef.current?.()} glow="rgba(34,211,238,0.3)" size={48}>
          <span style={{ fontSize:20 }}>📍</span>
        </FAB>
      </div>

      {/* Bottom right: QR */}
      <div style={{ position:'absolute', bottom:100, right:16, zIndex:20 }}>
        <FAB onClick={() => setShowBuskerPost(true)} glow="rgba(251,191,36,0.5)" color="linear-gradient(135deg,#fbbf24,#f59e0b)" size={52} style={{ marginBottom:10 }}>🎵</FAB>
        <button onClick={() => setShowQR(true)} style={{ width:60, height:60, borderRadius:'50%', background:'linear-gradient(135deg,#a855f7,#ec4899)', border:'3px solid rgba(255,255,255,0.2)', boxShadow:'0 0 0 4px rgba(168,85,247,0.2), 0 8px 24px rgba(168,85,247,0.5)', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', fontSize:26, animation:'qr-pulse 2s ease-in-out infinite' }}>📷</button>
        <div style={{ textAlign:'center', marginTop:4, fontSize:'9px', fontWeight:700, color:'rgba(255,255,255,0.5)', letterSpacing:'0.05em' }}>CHECK IN</div>
      </div>

      {/* Bottom left: Genre filter */}
      <div style={{ position:'absolute', bottom:100, left:16, zIndex:20 }}>
        <FAB onClick={() => setShowGenres(!showGenres)} glow={showGenres ? 'rgba(34,211,238,0.5)' : undefined} color={showGenres ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(15,15,40,0.85)'} size={52} style={{ border:`2px solid ${showGenres ? 'rgba(34,211,238,0.5)' : 'rgba(255,255,255,0.15)'}` }}>🎸</FAB>
        <div style={{ textAlign:'center', marginTop:4, fontSize:'9px', fontWeight:700, color:'rgba(255,255,255,0.5)', letterSpacing:'0.05em' }}>GENRE</div>
        {showGenres && (
          <div style={{ position:'absolute', bottom:64, left:0, background:'rgba(10,10,30,0.92)', backdropFilter:'blur(12px)', border:'1px solid rgba(34,211,238,0.3)', borderRadius:'1rem', padding:'10px', width:180, maxHeight:260, overflowY:'auto', boxShadow:'0 -8px 32px rgba(0,0,0,0.5)' }}>
            <p style={{ color:'rgba(255,255,255,0.5)', fontSize:'10px', fontWeight:700, margin:'0 0 8px', letterSpacing:'0.1em' }}>FILTER BY GENRE</p>
            <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
              {allGenres.map(g => (
                <button key={g} onClick={() => setSelectedGenres(prev => prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g])} style={{ borderRadius:999, padding:'3px 8px', fontSize:'10px', fontWeight:700, border:'1px solid', background:selectedGenres.includes(g)?'linear-gradient(135deg,#22d3ee,#3b82f6)':'rgba(255,255,255,0.05)', color:selectedGenres.includes(g)?'white':'rgba(255,255,255,0.5)', borderColor:selectedGenres.includes(g)?'#22d3ee':'rgba(255,255,255,0.1)', cursor:'pointer', textTransform:'capitalize' }}>{g.replace('_',' ')}</button>
              ))}
            </div>
            {selectedGenres.length > 0 && (
              <button onClick={() => setSelectedGenres([])} style={{ marginTop:8, width:'100%', background:'rgba(239,68,68,0.2)', border:'1px solid rgba(239,68,68,0.3)', borderRadius:999, color:'#fca5a5', fontSize:'10px', fontWeight:700, padding:'4px', cursor:'pointer' }}>Clear filters</button>
            )}
          </div>
        )}
      </div>

      {/* Center bottom: Overview + Live Now */}
      <div style={{ position:'absolute', bottom:100, left:'50%', transform:'translateX(-50%)', zIndex:20, display:'flex', flexDirection:'column', alignItems:'center', gap:8 }}>
        <button onClick={toggleOverview} style={{ background:isOverview?'linear-gradient(135deg,#22d3ee,#3b82f6)':'rgba(10,10,30,0.85)', border:`2px solid ${isOverview?'rgba(34,211,238,0.6)':'rgba(255,255,255,0.15)'}`, backdropFilter:'blur(8px)', borderRadius:999, padding:'6px 16px', color:isOverview?'white':'rgba(255,255,255,0.6)', fontWeight:700, fontSize:'11px', cursor:'pointer', display:'flex', alignItems:'center', gap:6, boxShadow:isOverview?'0 0 0 3px rgba(34,211,238,0.2), 0 4px 16px rgba(34,211,238,0.3)':'0 4px 16px rgba(0,0,0,0.3)', letterSpacing:'0.05em', fontFamily:'Poppins,sans-serif', transition:'all 0.3s' }}>
          {isOverview ? '🔍 STREET VIEW' : '🗺️ OVERVIEW'}
        </button>
        {todayEvents.length > 0 && (
          <button onClick={() => setShowEvents(!showEvents)} style={{ background:'linear-gradient(135deg,#fbbf24,#f59e0b)', border:'2px solid rgba(255,255,255,0.3)', borderRadius:999, padding:'8px 18px', color:'white', fontWeight:800, fontSize:'12px', cursor:'pointer', display:'flex', alignItems:'center', gap:6, boxShadow:'0 0 0 3px rgba(251,191,36,0.2), 0 8px 20px rgba(251,191,36,0.4)', fontFamily:'Poppins,sans-serif', whiteSpace:'nowrap' }}>
            🎵 {todayEvents.length} Live Now {showEvents ? '▲' : '▼'}
          </button>
        )}
        {showEvents && (
          <div style={{ position:'absolute', bottom:90, left:'50%', transform:'translateX(-50%)', background:'rgba(10,10,30,0.95)', backdropFilter:'blur(16px)', border:'1px solid rgba(251,191,36,0.3)', borderRadius:'1rem', padding:'12px', width:280, maxHeight:240, overflowY:'auto', boxShadow:'0 -8px 32px rgba(0,0,0,0.6)' }}>
            {todayEvents.map(e => (
              <div key={e.id} style={{ padding:'8px', borderRadius:'0.75rem', marginBottom:6, background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                <div>
                  <p style={{ fontWeight:700, color:'white', margin:0, fontSize:'12px', fontFamily:'Poppins,sans-serif' }}>{e.artist_name}</p>
                  <p style={{ color:'rgba(255,255,255,0.4)', margin:0, fontSize:'10px' }}>{venueMap[e.venue_id]?.name} · {e.start_time}</p>
                </div>
                <span style={{ background:'rgba(34,211,238,0.15)', border:'1px solid rgba(34,211,238,0.3)', borderRadius:999, padding:'2px 8px', fontSize:'10px', color:'#22d3ee', fontWeight:700, textTransform:'capitalize', whiteSpace:'nowrap' }}>{e.genre?.replace('_',' ')}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <style>{`
        @keyframes qr-pulse {
          0%,100% { box-shadow:0 0 0 4px rgba(168,85,247,0.2),0 8px 24px rgba(168,85,247,0.5); }
          50% { box-shadow:0 0 0 8px rgba(168,85,247,0.1),0 8px 32px rgba(168,85,247,0.7); }
        }
      `}</style>
    </div>
  )
}
