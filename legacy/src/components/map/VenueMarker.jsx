import React from 'react'
import { Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { Link } from 'react-router-dom'

const VENUE_ICONS = {
  bar:           { dance: '🍺', pin: '🎵' },
  club:          { dance: '🌃', pin: '🎵' },
  concert_hall:  { dance: '🏛️', pin: '🎵' },
  restaurant:    { dance: '🍽️', pin: '🎵' },
  outdoor_space: { dance: '🌳', pin: '🎵' },
  cafe:          { dance: '☕', pin: '🎵' },
  theater:       { dance: '🎭', pin: '🎵' },
}

export default function VenueMarker({ venue, events = [] }) {
  const today = new Date().toISOString().split('T')[0]
  const todayEvents = events.filter(e => e.date === today)
  const hasEvents = todayEvents.length > 0
  const icons = VENUE_ICONS[venue.venue_type] || { dance: '🏠', pin: '🏠' }

  const icon = L.divIcon({
    html: `
      <div style="position:relative;width:60px;height:70px;display:flex;flex-direction:column;align-items:center;">
        
        ${hasEvents ? `
        <!-- Dancing building -->
        <div style="
          font-size:1.8rem;
          animation:venue-dance 0.5s ease-in-out infinite alternate;
          filter:drop-shadow(0 0 10px rgba(251,191,36,0.9));
          position:relative;z-index:2;
        ">${icons.dance}</div>

        <!-- Flying music notes -->
        <div style="position:absolute;top:-8px;left:2px;font-size:0.7rem;animation:note-fly1 1s ease-in-out infinite;opacity:0.9;">🎵</div>
        <div style="position:absolute;top:-12px;right:2px;font-size:0.6rem;animation:note-fly2 1.2s ease-in-out infinite 0.3s;opacity:0.9;">🎶</div>
        <div style="position:absolute;top:-6px;left:50%;font-size:0.5rem;animation:note-fly3 0.9s ease-in-out infinite 0.15s;opacity:0.8;">♪</div>

        <!-- Glowing ring -->
        <div style="
          position:absolute;top:4px;left:50%;transform:translateX(-50%);
          width:44px;height:44px;border-radius:50%;
          border:3px solid #fcd34d;
          animation:glow-ring 0.8s ease-in-out infinite alternate;
        "></div>

        <!-- Pin body -->
        <div style="
          width:44px;height:44px;
          background:linear-gradient(135deg,#f59e0b,#ef4444);
          border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          border:4px solid white;
          box-shadow:0 6px 20px rgba(245,158,11,0.6);
          position:relative;z-index:2;
          animation:marker-bounce 0.5s ease-in-out infinite alternate;
          display:flex;align-items:center;justify-content:center;
        ">
          <span style="transform:rotate(45deg);font-size:1.3rem;line-height:1;">${icons.pin}</span>
        </div>

        <!-- Shadow -->
        <div style="
          width:36px;height:6px;
          background:rgba(0,0,0,0.2);border-radius:50%;margin-top:2px;
          animation:shadow-squish 0.5s ease-in-out infinite alternate;
        "></div>

        ` : `
        <!-- Static pin for no events -->
        <div style="
          width:44px;height:44px;
          background:linear-gradient(135deg,#8b5cf6,#ec4899);
          border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          border:4px solid white;
          box-shadow:0 4px 12px rgba(139,92,246,0.4);
          display:flex;align-items:center;justify-content:center;
        ">
          <span style="transform:rotate(45deg);font-size:1.3rem;line-height:1;">${icons.pin}</span>
        </div>
        <div style="width:28px;height:6px;background:rgba(0,0,0,0.15);border-radius:50%;margin-top:2px;"></div>
        `}

        ${venue.is_supporter ? `
        <span style="
          position:absolute;top:-10px;right:0;font-size:1rem;
          animation:star-twinkle 1.5s ease-in-out infinite;
          filter:drop-shadow(0 0 4px rgba(251,191,36,0.9));
        ">⭐</span>` : ''}
      </div>

      <style>
        @keyframes venue-dance {
          0%  { transform:translateY(0) rotate(-8deg) scale(1); }
          100%{ transform:translateY(-8px) rotate(8deg) scale(1.15); }
        }
        @keyframes marker-bounce {
          0%  { transform:rotate(-45deg) translateY(0); box-shadow:0 6px 20px rgba(245,158,11,0.6); }
          100%{ transform:rotate(-45deg) translateY(-6px); box-shadow:0 12px 28px rgba(245,158,11,0.8); }
        }
        @keyframes glow-ring {
          0%  { opacity:0.6; transform:translateX(-50%) scale(1); }
          100%{ opacity:1;   transform:translateX(-50%) scale(1.25); }
        }
        @keyframes note-fly1 {
          0%  { transform:translateY(0) rotate(0deg); opacity:0.9; }
          50% { transform:translateY(-16px) rotate(15deg); opacity:1; }
          100%{ transform:translateY(-28px) rotate(-5deg); opacity:0; }
        }
        @keyframes note-fly2 {
          0%  { transform:translateY(0) rotate(0deg); opacity:0.9; }
          50% { transform:translateY(-20px) rotate(-20deg); opacity:1; }
          100%{ transform:translateY(-34px) rotate(10deg); opacity:0; }
        }
        @keyframes note-fly3 {
          0%  { transform:translateY(0); opacity:0.8; }
          100%{ transform:translateY(-24px); opacity:0; }
        }
        @keyframes shadow-squish {
          0%  { transform:scaleX(1); opacity:0.2; }
          100%{ transform:scaleX(0.7); opacity:0.08; }
        }
        @keyframes star-twinkle {
          0%,100%{ transform:scale(1) rotate(0deg); opacity:1; }
          50%    { transform:scale(1.3) rotate(20deg); opacity:0.7; }
        }
      </style>
    `,
    className: '',
    iconSize: [60, 70],
    iconAnchor: [30, 70],
    popupAnchor: [0, -72],
  })

  return (
    <Marker position={[venue.latitude, venue.longitude]} icon={icon}>
      <Popup minWidth={240}>
        <div style={{ padding: '4px 2px', fontFamily: 'Inter, sans-serif' }}>
          <h3 style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: '#1e293b', margin: '0 0 4px' }}>
            {icons.dance} {venue.name}
          </h3>
          <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 8px', textTransform: 'capitalize' }}>{venue.venue_type.replace('_', ' ')}</p>
          <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 8px' }}>{venue.address}</p>

          {hasEvents ? (
            <div style={{ marginBottom: 8 }}>
              <p style={{ fontWeight: 700, fontSize: '12px', color: '#b45309', marginBottom: 4 }}>🎤 Live today:</p>
              {todayEvents.slice(0, 2).map(e => (
                <div key={e.id} style={{
                  background: 'linear-gradient(90deg,#fef9c3,#fef3c7)',
                  border: '1px solid #fcd34d',
                  borderRadius: 8, padding: '4px 8px', marginBottom: 4,
                }}>
                  <div style={{ fontWeight: 700, fontSize: '12px', color: '#92400e' }}>{e.artist_name}</div>
                  <div style={{ fontSize: '11px', color: '#b45309' }}>{e.genre} · {e.start_time}</div>
                </div>
              ))}
              {todayEvents.length > 2 && (
                <p style={{ fontSize: '11px', color: '#7c3aed', fontWeight: 700 }}>+{todayEvents.length - 2} more 🎵</p>
              )}
            </div>
          ) : (
            <p style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic', marginBottom: 8 }}>No live music today.</p>
          )}

          {venue.is_supporter && (
            <div style={{ background: 'linear-gradient(90deg,#fef9c3,#fef3c7)', border: '2px solid #fcd34d', borderRadius: 8, padding: '4px 8px', marginBottom: 8, fontSize: '11px', fontWeight: 700, color: '#92400e' }}>
              ⭐ MusicMap Supporter Venue
            </div>
          )}
          {venue.special_offers && (
            <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 8, padding: '4px 8px', marginBottom: 8, fontSize: '11px', fontWeight: 700, color: '#15803d' }}>
              🎁 {venue.special_offers}
            </div>
          )}

          <Link
            to={`/venue/${venue.id}`}
            style={{
              display: 'block', textAlign: 'center',
              background: 'linear-gradient(135deg,#22d3ee,#3b82f6)',
              color: 'white', borderRadius: 999, padding: '6px 0',
              fontWeight: 700, fontSize: '12px', textDecoration: 'none', marginTop: 4,
            }}
          >
            🎵 Explore Venue
          </Link>
        </div>
      </Popup>
    </Marker>
  )
}
