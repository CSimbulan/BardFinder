import React from 'react'
import { WalkingAvatarCanvas } from './map/UserAvatarMarker'

export default function CityAvatar({
  character = {},
  equippedItems = {},
  username = '',
  level = 1,
  size = 120,
  showName = true,
  fps = 8,
}) {
  const outfitColor = equippedItems.shirt?.color || character.outfit || '#1e40af'

  return (
    <div style={{
      position: 'relative',
      width: '100%',
      height: 300,
      borderRadius: '1.5rem',
      overflow: 'hidden',
      border: '1px solid rgba(34,211,238,0.25)',
      boxShadow: '0 0 0 1px rgba(34,211,238,0.08), 0 8px 40px rgba(0,0,0,0.6)',
    }}>

      <svg width="100%" height="100%" viewBox="0 0 600 300"
        preserveAspectRatio="xMidYMid slice"
        style={{ position:'absolute', inset:0, pointerEvents:'none' }}>
        <defs>
          <linearGradient id="cf-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#020208"/>
            <stop offset="70%"  stopColor="#07102a"/>
            <stop offset="100%" stopColor="#0d1a3a"/>
          </linearGradient>
          <radialGradient id="cf-moon-halo" cx="50%" cy="50%">
            <stop offset="0%"  stopColor="#fefce8" stopOpacity="0.2"/>
            <stop offset="100%" stopColor="transparent"/>
          </radialGradient>
          <linearGradient id="cf-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"  stopColor="#0d1a3a"/>
            <stop offset="100%" stopColor="#020510"/>
          </linearGradient>
          <filter id="cf-glow"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <filter id="cf-softglow"><feGaussianBlur stdDeviation="1.5"/></filter>
        </defs>

        {/* Sky */}
        <rect width="600" height="300" fill="url(#cf-sky)"/>

        {/* Stars — more in the top half */}
        {[[20,18],[55,8],[95,25],[140,12],[185,20],[230,6],[270,28],[310,14],[355,22],[400,8],[440,30],[480,16],[520,10],[560,24],
          [15,50],[75,42],[160,55],[250,38],[340,48],[430,35],[510,52],[35,80],[120,72],[200,85],[290,68],[380,78],[470,65],[555,75]
        ].map(([x,y],i)=>(
          <circle key={i} cx={x} cy={y} r={i%4===0?1.4:0.8} fill="white" opacity={0.15+i%5*0.06}/>
        ))}

        {/* Moon */}
        <circle cx="520" cy="48" r="32" fill="url(#cf-moon-halo)"/>
        <circle cx="520" cy="48" r="20" fill="#fefce8" opacity="0.9"/>
        <circle cx="530" cy="41" r="16" fill="url(#cf-sky)"/>

        {/* ── Back buildings (far layer) ── */}
        {[[0,155,45],[55,138,38],[100,145,52],[165,132,40],[260,130,35],[305,140,44],[350,135,36],[395,148,48],[445,138,40],[500,152,42],[548,140,52]].map(([x,y,w],i)=>(
          <rect key={i} x={x} y={y} width={w} height={300-y} fill="rgba(4,8,22,0.9)"/>
        ))}

        {/* ── CN Tower — top 40% of card ── */}
        <rect x="293" y="18"  width="14" height="262" fill="#22d3ee" opacity="0.1" filter="url(#cf-softglow)"/>
        <rect x="298" y="25"  width="4"  height="220" fill="#22d3ee" opacity="0.5"/>
        <polygon points="282,185 296,85 304,85 318,185" fill="#0a1530"/>
        <rect x="286" y="83"  width="28" height="12"  rx="6" fill="#0a1530" stroke="#22d3ee" strokeWidth="1.2" opacity="0.85"/>
        <circle cx="300" cy="25" r="4" fill="#22d3ee" filter="url(#cf-glow)" opacity="0.95"/>
        <circle cx="300" cy="25" r="2" fill="white"/>

        {/* ── Main front buildings ── */}
        <rect x="0"   y="178" width="68"  height="122" rx="2" fill="#0a1228"/>
        <rect x="72"  y="155" width="55"  height="145" rx="2" fill="#08102a"/>
        <rect x="132" y="165" width="70"  height="135" rx="2" fill="#0a1228"/>

        <rect x="340" y="162" width="65"  height="138" rx="2" fill="#08102a"/>
        <rect x="410" y="178" width="55"  height="122" rx="2" fill="#0a1228"/>
        <rect x="470" y="155" width="75"  height="145" rx="2" fill="#08102a"/>
        <rect x="548" y="168" width="52"  height="132" rx="2" fill="#0a1228"/>

        {/* Windows left */}
        {[[8,190],[8,208],[8,226],[8,244],[22,190],[22,208],[22,226],[36,190],[36,208],[50,190]].map(([x,y],i)=>(
          <rect key={`wl${i}`} x={x} y={y} width="9" height="11" rx="1.5" fill={['#fbbf24','#22d3ee','#a855f7','#ec4899'][i%4]} opacity="0.55"/>
        ))}
        {[[78,165],[78,183],[78,201],[78,219],[92,165],[92,183],[92,201],[106,165],[106,183]].map(([x,y],i)=>(
          <rect key={`wm${i}`} x={x} y={y} width="9" height="11" rx="1.5" fill={['#22d3ee','#fbbf24','#ec4899','#a855f7'][i%4]} opacity="0.5"/>
        ))}

        {/* Windows right */}
        {[[348,172],[348,190],[348,208],[362,172],[362,190],[362,208],[376,172],[376,190]].map(([x,y],i)=>(
          <rect key={`wr${i}`} x={x} y={y} width="9" height="11" rx="1.5" fill={['#a855f7','#22d3ee','#fbbf24','#ec4899'][i%4]} opacity="0.5"/>
        ))}
        {[[478,165],[478,183],[478,201],[492,165],[492,183],[492,201],[506,165],[506,183],[520,165]].map(([x,y],i)=>(
          <rect key={`wr3${i}`} x={x} y={y} width="9" height="11" rx="1.5" fill={['#22d3ee','#a855f7','#fbbf24','#ec4899'][i%4]} opacity="0.5"/>
        ))}

        {/* Neon signs */}
        <text x="78"  y="150" fontSize="10" fill="#22d3ee" fontWeight="bold" fontFamily="monospace" filter="url(#cf-glow)" opacity="0.9">LIVE</text>
        <text x="348" y="158" fontSize="9"  fill="#ec4899" fontWeight="bold" fontFamily="monospace" filter="url(#cf-glow)" opacity="0.9">MUSIC</text>
        <text x="478" y="150" fontSize="9"  fill="#a855f7" fontWeight="bold" fontFamily="monospace" filter="url(#cf-glow)" opacity="0.85">BARD</text>

        {/* Street */}
        <rect x="0" y="262" width="600" height="38" fill="url(#cf-ground)"/>
        <rect x="0" y="262" width="600" height="2"  fill="rgba(34,211,238,0.28)"/>
        <rect x="60"  y="264" width="80"  height="14" rx="4" fill="rgba(34,211,238,0.05)"/>
        <rect x="240" y="264" width="120" height="14" rx="4" fill="rgba(168,85,247,0.05)"/>
        <rect x="440" y="264" width="100" height="14" rx="4" fill="rgba(34,211,238,0.04)"/>

        {/* Street lights */}
        {[55,545].map((x,i)=>(
          <g key={i}>
            <rect x={x} y="195" width="3" height="68" fill="#1e293b"/>
            <circle cx={x+1.5} cy="195" r="9" fill="#fbbf24" opacity="0.2" filter="url(#cf-softglow)"/>
            <circle cx={x+1.5} cy="195" r="4" fill="#fef3c7" opacity="0.9"/>
          </g>
        ))}
      </svg>

      {/* ── Character — dead centre, hero size ── */}
      <div style={{
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-end',
        paddingBottom: 36,
        zIndex: 10,
      }}>
        {/* Ground shadow */}
        <div style={{ position:'absolute', bottom:30, left:'50%', transform:'translateX(-50%)', width:size*0.65, height:12, borderRadius:'50%', background:'rgba(0,0,0,0.5)', filter:'blur(6px)' }}/>

        <WalkingAvatarCanvas
          character={character}
          equippedItems={equippedItems}
          size={size}
          fps={fps}
        />

        {showName && username && (
          <div style={{
            marginTop: 8,
            background: 'rgba(6,6,22,0.88)',
            border: `1px solid ${outfitColor}80`,
            borderRadius: 999,
            padding: '4px 16px',
            fontSize: 12,
            fontWeight: 800,
            color: 'white',
            fontFamily: 'Poppins,sans-serif',
            letterSpacing: '0.04em',
            boxShadow: `0 0 12px ${outfitColor}40`,
            backdropFilter: 'blur(6px)',
            whiteSpace: 'nowrap',
          }}>{username}</div>
        )}
      </div>
    </div>
  )
}
