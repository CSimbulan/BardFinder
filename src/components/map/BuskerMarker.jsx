import React from 'react'
import { Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { Link } from 'react-router-dom'

const GENRE_COLORS = {
  jazz:'#f59e0b', blues:'#3b82f6', folk:'#84cc16', rock:'#ef4444',
  pop:'#ec4899', indie:'#22d3ee', classical:'#e879f9', hip_hop:'#f97316',
  electronic:'#a855f7', reggae:'#22c55e', default:'#22d3ee',
}

export default function BuskerMarker({ busker }) {
  const color = GENRE_COLORS[busker.genre] || GENRE_COLORS.default
  const isSpotted = busker.type === 'spotted'

  const icon = L.divIcon({
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;width:48px">
        <!-- Pulse -->
        <div style="position:absolute;top:0;left:50%;transform:translateX(-50%);width:44px;height:44px;border-radius:50%;border:2px solid ${color};animation:bpulse 2s ease-out infinite;opacity:0"></div>
        <!-- Icon -->
        <div style="
          width:42px;height:42px;border-radius:50%;
          background:linear-gradient(135deg,${color}30,${color}15);
          border:2px solid ${color};
          display:flex;align-items:center;justify-content:center;
          font-size:1.3rem;
          box-shadow:0 0 0 3px ${color}20, 0 4px 16px rgba(0,0,0,0.5);
          position:relative;z-index:2;
        ">${isSpotted ? '👀' : '🎵'}</div>
        <!-- Name tag -->
        <div style="
          background:rgba(8,8,28,0.92);
          border:1px solid ${color}60;
          color:white;font-size:8px;font-weight:800;
          padding:2px 7px;border-radius:999px;
          margin-top:3px;white-space:nowrap;
          font-family:Poppins,sans-serif;
          box-shadow:0 2px 8px rgba(0,0,0,0.5), 0 0 6px ${color}33;
          max-width:80px;overflow:hidden;text-overflow:ellipsis;
        ">${busker.name.slice(0,12)}</div>
        <style>
          @keyframes bpulse{0%{transform:translateX(-50%) scale(0.8);opacity:0.8}100%{transform:translateX(-50%) scale(2.2);opacity:0}}
        </style>
      </div>
    `,
    className: '',
    iconSize: [48, 68],
    iconAnchor: [24, 68],
  })

  return (
    <Marker position={[busker.lat, busker.lng]} icon={icon}>
      <Popup>
        <div style={{ background:'rgba(10,10,30,0.98)', border:`1px solid ${color}40`, borderRadius:'1rem', padding:'14px', minWidth:200, color:'white', fontFamily:'Poppins,sans-serif' }}>
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
            <span style={{ fontSize:'1.4rem' }}>{isSpotted ? '👀' : '🎵'}</span>
            <div>
              <p style={{ fontWeight:800, margin:0, fontSize:'14px' }}>{busker.name}</p>
              <span style={{ background:`${color}20`, border:`1px solid ${color}30`, borderRadius:999, padding:'1px 8px', fontSize:'10px', color, fontWeight:700, textTransform:'capitalize' }}>
                {busker.genre?.replace('_',' ')}
              </span>
            </div>
          </div>
          {busker.description && <p style={{ color:'rgba(255,255,255,0.6)', fontSize:'12px', margin:'0 0 8px', lineHeight:1.4 }}>{busker.description}</p>}
          {busker.tip_link && (
            <a href={busker.tip_link.startsWith('http') ? busker.tip_link : `mailto:${busker.tip_link}`} target="_blank" rel="noreferrer"
              style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'8px', background:`${color}18`, border:`1px solid ${color}30`, borderRadius:'0.75rem', color, fontWeight:700, fontSize:'12px', textDecoration:'none', marginBottom:6 }}>
              💰 Tip this Artist
            </a>
          )}
          <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'10px', margin:0, textAlign:'center' }}>Live now · expires soon</p>
        </div>
      </Popup>
    </Marker>
  )
}
