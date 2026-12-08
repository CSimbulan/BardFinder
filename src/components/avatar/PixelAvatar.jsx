import React from 'react'

// Colour palette
const SKIN_DEFAULT = '#EDB98A'
const HAIR_DEFAULT = '#1a1a1a'
const SHIRT_DEFAULT = '#1e40af'
const PANTS_DEFAULT = '#1e293b'
const SHOE_DEFAULT  = '#0f172a'

export default function PixelAvatar({
  equippedItems = {},
  character = {},
  size = 120,
  animate = false,
}) {
  const skin      = character.skin      || SKIN_DEFAULT
  const hairCol   = character.hairColor || HAIR_DEFAULT
  const shirtCol  = equippedItems.shirt?.color  || character.outfit || SHIRT_DEFAULT
  const pantsCol  = equippedItems.pants?.color  || PANTS_DEFAULT
  const shoeCol   = equippedItems.shoes?.color  || SHOE_DEFAULT
  const hatCol    = equippedItems.hat?.color    || null
  const accCol    = equippedItems.accessory?.color || null
  const hair      = character.hair || 'short'

  // We draw on a 16×20 pixel grid
  const G = size / 16
  const W = size
  const H = size * 1.25

  const px = (x, y, fill, key, w=1, h=1) =>
    <rect key={key} x={x*G} y={y*G} width={w*G} height={h*G} fill={fill} rx={G*0.15} />

  const els = []
  let k = 0
  const add = (x, y, fill, w=1, h=1) => { els.push(px(x, y, fill, k++, w, h)); }

  // ── Shadow ──
  els.push(<ellipse key="shadow" cx={W/2} cy={H-G*0.4} rx={G*3.5} ry={G*0.5} fill="rgba(0,0,0,0.25)" />)

  // ── SHOES ──
  add(3, 17, shoeCol, 3, 1.2)
  add(10, 17, shoeCol, 3, 1.2)
  // shoe shine
  add(3.3, 17.1, 'rgba(255,255,255,0.18)', 1, 0.4)
  add(10.3, 17.1, 'rgba(255,255,255,0.18)', 1, 0.4)

  // ── LEGS ──
  add(4, 13.5, pantsCol, 3, 4)
  add(9, 13.5, pantsCol, 3, 4)
  // crease highlight
  add(4.3, 14, 'rgba(255,255,255,0.08)', 0.6, 3)
  add(9.3, 14, 'rgba(255,255,255,0.08)', 0.6, 3)

  // ── TORSO ──
  add(3.5, 7, shirtCol, 9, 7)
  // collar
  add(6.5, 7, 'rgba(255,255,255,0.15)', 3, 1)
  // shirt crease/shadow
  add(3.5, 7, 'rgba(0,0,0,0.15)', 0.5, 7)
  add(12, 7, 'rgba(0,0,0,0.12)', 0.5, 7)

  // ── ARMS ──
  add(1.5, 7.5, shirtCol, 2.2, 5.5)
  add(12.3, 7.5, shirtCol, 2.2, 5.5)
  // arm shading
  add(1.5, 7.5, 'rgba(0,0,0,0.1)', 0.4, 5.5)
  add(14.1, 7.5, 'rgba(0,0,0,0.1)', 0.4, 5.5)

  // ── HANDS ──
  add(1.3, 12.8, skin, 2.4, 1.8)
  add(12.3, 12.8, skin, 2.4, 1.8)

  // ── NECK ──
  add(6.8, 5.5, skin, 2.4, 1.8)

  // ── HEAD ──
  // head base
  els.push(<rect key="head" x={G*3.5} y={G*0.5} width={G*9} height={G*6} rx={G*1.2} fill={skin} />)
  // head shading sides
  add(3.5, 0.5, 'rgba(0,0,0,0.06)', 1, 6)
  add(11.5, 0.5, 'rgba(0,0,0,0.06)', 1, 6)
  // cheeks blush
  els.push(<ellipse key="blush-l" cx={G*5} cy={G*4.2} rx={G*0.8} ry={G*0.5} fill="rgba(255,150,120,0.3)" />)
  els.push(<ellipse key="blush-r" cx={G*11} cy={G*4.2} rx={G*0.8} ry={G*0.5} fill="rgba(255,150,120,0.3)" />)

  // ── EYES ──
  // whites
  els.push(<rect key="ew-l" x={G*5.2} y={G*2.2} width={G*2} height={G*1.6} rx={G*0.4} fill="white" />)
  els.push(<rect key="ew-r" x={G*8.8} y={G*2.2} width={G*2} height={G*1.6} rx={G*0.4} fill="white" />)
  // pupils
  els.push(<circle key="ep-l" cx={G*6.4} cy={G*3} r={G*0.55} fill="#1a1a2e" />)
  els.push(<circle key="ep-r" cx={G*10} cy={G*3} r={G*0.55} fill="#1a1a2e" />)
  // iris
  els.push(<circle key="ei-l" cx={G*6.4} cy={G*3} r={G*0.35} fill="#3b82f6" />)
  els.push(<circle key="ei-r" cx={G*10} cy={G*3} r={G*0.35} fill="#3b82f6" />)
  // highlight
  els.push(<circle key="eh-l" cx={G*6.1} cy={G*2.7} r={G*0.15} fill="white" />)
  els.push(<circle key="eh-r" cx={G*9.7} cy={G*2.7} r={G*0.15} fill="white" />)

  // ── MOUTH ──
  els.push(<path key="mouth" d={`M ${G*6} ${G*4.8} Q ${G*8} ${G*5.6} ${G*10} ${G*4.8}`} stroke="rgba(180,90,80,0.8)" strokeWidth={G*0.35} fill="none" strokeLinecap="round" />)

  // ── HAIR ──
  const hairStyle = {
    short:  () => {
      els.push(<rect key="hair-top" x={G*3.5} y={G*0.2} width={G*9} height={G*1.8} rx={G*0.8} fill={hairCol} />)
      add(3.5, 0.2, 'rgba(255,255,255,0.15)', 3, 0.6)
    },
    long:   () => {
      els.push(<rect key="hair-top" x={G*3.5} y={G*0.2} width={G*9} height={G*1.8} rx={G*0.8} fill={hairCol} />)
      add(3.5, 1.5, hairCol, 1.5, 5)
      add(11, 1.5, hairCol, 1.5, 5)
    },
    curly:  () => {
      for (let i = 0; i < 5; i++) {
        els.push(<circle key={`curl${i}`} cx={G*(4.5+i*1.8)} cy={G*0.8} r={G*1.1} fill={hairCol} />)
      }
      els.push(<rect key="hair-fill" x={G*3.5} y={G*0.5} width={G*9} height={G*1.2} fill={hairCol} />)
    },
    mohawk: () => {
      els.push(<rect key="hawk" x={G*7} y={G*-1.5} width={G*2} height={G*2.5} rx={G*0.5} fill={hairCol} />)
      add(3.5, 1, hairCol, 2, 1.5)
      add(10.5, 1, hairCol, 2, 1.5)
    },
    bun:    () => {
      els.push(<rect key="hair-base" x={G*3.5} y={G*0.5} width={G*9} height={G*1.5} rx={G*0.6} fill={hairCol} />)
      els.push(<circle key="bun" cx={G*8} cy={G*0.2} r={G*1.6} fill={hairCol} />)
      els.push(<circle key="bun-shine" cx={G*7.4} cy={G*-0.4} r={G*0.5} fill="rgba(255,255,255,0.2)" />)
    },
    bald:   () => {},
  }
  ;(hairStyle[hair] || hairStyle.short)()

  // ── ACCESSORIES ──
  if (accCol) {
    // Guitar accessory hint
    add(0.5, 9, accCol, 1.2, 3)
    add(0.5, 11.5, accCol, 1.8, 0.5)
  }

  // ── HAT ──
  if (hatCol) {
    els.push(<rect key="hat-brim" x={G*2.5} y={G*1.2} width={G*11} height={G*0.8} rx={G*0.3} fill={hatCol} />)
    els.push(<rect key="hat-top" x={G*4.5} y={G*-1.5} width={G*7} height={G*3} rx={G*0.6} fill={hatCol} />)
    add(4.5, -1.5, 'rgba(255,255,255,0.12)', 3, 0.7)
    // hat band
    add(4.5, 1, 'rgba(0,0,0,0.2)', 7, 0.5)
  }

  // ── ANIMATE (idle bob) ──
  const animStyle = animate ? {
    animation: 'avatar-bob 1.8s ease-in-out infinite',
    transformOrigin: 'bottom center',
  } : {}

  return (
    <svg
      width={W} height={H}
      viewBox={`0 0 ${W} ${H}`}
      style={{ display:'block', imageRendering:'pixelated', ...animStyle }}
    >
      {els}
      <style>{`
        @keyframes avatar-bob {
          0%,100% { transform: translateY(0); }
          50%      { transform: translateY(-${G*0.6}px); }
        }
      `}</style>
    </svg>
  )
}
