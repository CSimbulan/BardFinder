import React, { useEffect, useRef } from 'react'
import { Marker, useMap } from 'react-leaflet'
import L from 'leaflet'

// ── Item icon SVGs (recognizable silhouettes, not just dots) ──
const ITEM_ICONS = {
  // Hats
  hat_beanie:    (c) => `<rect x="4" y="8" width="24" height="12" rx="12" fill="${c}"/><rect x="2" y="16" width="28" height="4" rx="2" fill="${c}"/>`,
  hat_cap:       (c) => `<path d="M4 18 Q16 6 28 18 L28 20 L4 20Z" fill="${c}"/><rect x="0" y="18" width="32" height="4" rx="2" fill="${c}"/>`,
  hat_cowboy:    (c) => `<path d="M8 16 Q16 4 24 16" fill="none" stroke="${c}" stroke-width="4"/><rect x="0" y="18" width="32" height="4" rx="2" fill="${c}"/>`,
  hat_tophat:    (c) => `<rect x="8" y="4" width="16" height="16" rx="2" fill="${c}"/><rect x="4" y="18" width="24" height="4" rx="2" fill="${c}"/>`,
  hat_crown:     (c) => `<path d="M4 20 L4 10 L10 16 L16 6 L22 16 L28 10 L28 20Z" fill="${c}"/><rect x="4" y="20" width="24" height="3" rx="1" fill="${c}"/>`,
  hat_bucket:    (c) => `<path d="M6 20 Q6 6 16 6 Q26 6 26 20" fill="${c}"/><rect x="3" y="18" width="26" height="4" rx="2" fill="${c}"/>`,
  hat_beret:     (c) => `<ellipse cx="16" cy="13" rx="13" ry="9" fill="${c}"/><rect x="12" y="6" width="6" height="4" rx="2" fill="${c}"/>`,
  hat_halo:      (c) => `<ellipse cx="16" cy="10" rx="12" ry="4" fill="none" stroke="${c}" stroke-width="3"/><ellipse cx="16" cy="10" rx="12" ry="4" fill="${c}" opacity="0.3"/>`,
  // Shirts
  shirt_black:   (c) => `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><path d="M10 6 L16 10 L22 6" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>`,
  shirt_band:    (c) => `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><rect x="10" y="14" width="12" height="8" rx="1" fill="rgba(255,255,255,0.15)"/>`,
  shirt_flannel: (c) => `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><line x1="4" y1="16" x2="28" y2="16" stroke="rgba(255,255,255,0.2)" stroke-width="2"/><line x1="16" y1="6" x2="16" y2="28" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>`,
  shirt_denim:   (c) => `<path d="M2 12 L10 6 L16 10 L22 6 L30 12 L28 28 L4 28Z" fill="${c}"/><path d="M10 6 L10 12" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/><path d="M22 6 L22 12" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>`,
  shirt_leather: (c) => `<path d="M2 12 L10 6 L16 10 L22 6 L30 12 L28 28 L4 28Z" fill="${c}"/><path d="M8 12 L8 26" stroke="rgba(255,255,255,0.15)" stroke-width="3"/><path d="M24 12 L24 26" stroke="rgba(255,255,255,0.15)" stroke-width="3"/>`,
  shirt_hoodie:  (c) => `<path d="M4 10 L10 6 L16 12 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><path d="M12 6 Q16 12 20 6" fill="${c}" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>`,
  shirt_neon:    (c) => `<path d="M2 10 L10 4 L16 10 L22 4 L30 10 L30 28 L2 28Z" fill="${c}"/><path d="M2 10 L10 4 L16 10 L22 4 L30 10" fill="none" stroke="white" stroke-width="1.5" opacity="0.4"/>`,
  shirt_suit:    (c) => `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><path d="M16 10 L13 28 M16 10 L19 28" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/><rect x="12" y="10" width="8" height="10" rx="1" fill="rgba(255,255,255,0.08)"/>`,
  // Pants
  pants_black:   (c) => `<rect x="6" y="4" width="20" height="12" rx="2" fill="${c}"/><rect x="6" y="14" width="8" height="16" rx="3" fill="${c}"/><rect x="18" y="14" width="8" height="16" rx="3" fill="${c}"/>`,
  pants_ripped:  (c) => `<rect x="6" y="4" width="20" height="12" rx="2" fill="${c}"/><rect x="6" y="14" width="8" height="16" rx="3" fill="${c}"/><rect x="18" y="14" width="8" height="16" rx="3" fill="${c}"/><line x1="8" y1="20" x2="12" y2="24" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/><line x1="20" y1="18" x2="24" y2="22" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>`,
  pants_cargos:  (c) => `<rect x="6" y="4" width="20" height="12" rx="2" fill="${c}"/><rect x="6" y="14" width="8" height="16" rx="3" fill="${c}"/><rect x="18" y="14" width="8" height="16" rx="3" fill="${c}"/><rect x="7" y="18" width="5" height="4" rx="1" fill="rgba(0,0,0,0.2)"/><rect x="20" y="18" width="5" height="4" rx="1" fill="rgba(0,0,0,0.2)"/>`,
  pants_plaid:   (c) => `<rect x="6" y="4" width="20" height="12" rx="2" fill="${c}"/><rect x="6" y="14" width="8" height="16" rx="3" fill="${c}"/><rect x="18" y="14" width="8" height="16" rx="3" fill="${c}"/><line x1="6" y1="12" x2="26" y2="12" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/><line x1="16" y1="4" x2="16" y2="30" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>`,
  pants_leather: (c) => `<rect x="5" y="4" width="22" height="12" rx="2" fill="${c}"/><rect x="5" y="14" width="9" height="16" rx="3" fill="${c}"/><rect x="18" y="14" width="9" height="16" rx="3" fill="${c}"/>`,
  pants_track:   (c) => `<rect x="6" y="4" width="20" height="12" rx="2" fill="${c}"/><rect x="6" y="14" width="8" height="16" rx="3" fill="${c}"/><rect x="18" y="14" width="8" height="16" rx="3" fill="${c}"/><line x1="7" y1="8" x2="7" y2="28" stroke="rgba(255,255,255,0.3)" stroke-width="2"/><line x1="25" y1="8" x2="25" y2="28" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>`,
  // Shoes
  shoes_sneaker: (c) => `<path d="M2 20 Q2 14 10 14 L26 14 Q30 14 30 18 L30 22 Q30 26 26 26 L6 26 Q2 26 2 22Z" fill="${c}"/><rect x="2" y="18" width="28" height="2" fill="rgba(200,200,200,0.5)"/>`,
  shoes_boots:   (c) => `<rect x="6" y="8" width="12" height="18" rx="2" fill="${c}"/><path d="M6 22 Q4 22 2 26 L28 26 Q26 22 18 22Z" fill="${c}"/><rect x="4" y="14" width="3" height="8" rx="1" fill="rgba(255,255,255,0.1)"/>`,
  shoes_hightop: (c) => `<rect x="6" y="6" width="12" height="20" rx="2" fill="${c}"/><path d="M6 22 Q4 24 2 26 L28 26 Q26 24 18 22Z" fill="${c}"/><line x1="8" y1="10" x2="16" y2="10" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>`,
  shoes_chelsea: (c) => `<path d="M4 18 Q4 8 12 8 L20 8 Q28 8 28 18 L28 26 Q28 28 26 28 L6 28 Q4 28 4 26Z" fill="${c}"/><ellipse cx="16" cy="16" rx="6" ry="4" fill="rgba(0,0,0,0.15)"/>`,
  shoes_platform:(c) => `<path d="M2 20 Q2 14 10 14 L26 14 Q30 14 30 18 L30 20 Q30 24 26 24 L6 24 Q2 24 2 20Z" fill="${c}"/><rect x="2" y="24" width="28" height="5" rx="1" fill="${c}" opacity="0.7"/>`,
  shoes_slides:  (c) => `<path d="M2 22 L30 22 L28 26 L4 26Z" fill="${c}"/><rect x="8" y="16" width="16" height="7" rx="8" fill="${c}" opacity="0.8"/>`,
  // Accessories
  acc_guitar:    (c) => `<path d="M20 4 Q28 4 28 12 Q28 18 22 20 L16 28 Q12 32 8 28 Q4 24 8 20 L16 14 Q18 8 20 4Z" fill="${c}"/><circle cx="11" cy="24" r="4" fill="${c}" stroke="rgba(0,0,0,0.3)" stroke-width="1"/><line x1="20" y1="4" x2="26" y2="4" stroke="rgba(255,255,255,0.4)" stroke-width="1.5"/><line x1="18" y1="15" x2="14" y2="22" stroke="rgba(255,255,255,0.3)" stroke-width="0.8"/>`,
  acc_chain:     (c) => `<circle cx="8" cy="16" r="3" fill="none" stroke="${c}" stroke-width="2"/><circle cx="14" cy="16" r="3" fill="none" stroke="${c}" stroke-width="2"/><circle cx="20" cy="16" r="3" fill="none" stroke="${c}" stroke-width="2"/><circle cx="26" cy="16" r="3" fill="none" stroke="${c}" stroke-width="2"/><line x1="8" y1="16" x2="26" y2="16" stroke="${c}" stroke-width="1"/>`,
  acc_shades:    (c) => `<rect x="2" y="12" width="10" height="8" rx="3" fill="${c}"/><rect x="20" y="12" width="10" height="8" rx="3" fill="${c}"/><line x1="12" y1="15" x2="20" y2="15" stroke="${c}" stroke-width="2"/><line x1="2" y1="15" x2="0" y2="13" stroke="${c}" stroke-width="1.5"/><line x1="30" y1="15" x2="32" y2="13" stroke="${c}" stroke-width="1.5"/>`,
  acc_headphones:(c) => `<path d="M6 16 Q6 4 16 4 Q26 4 26 16" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/><rect x="2" y="14" width="8" height="10" rx="4" fill="${c}"/><rect x="22" y="14" width="8" height="10" rx="4" fill="${c}"/>`,
  acc_camera:    (c) => `<rect x="4" y="10" width="24" height="18" rx="3" fill="${c}"/><circle cx="16" cy="19" r="6" fill="rgba(0,0,0,0.5)"/><circle cx="16" cy="19" r="4" fill="rgba(100,180,255,0.3)"/><rect x="8" y="6" width="8" height="5" rx="2" fill="${c}"/>`,
  acc_vinyl:     (c) => `<circle cx="16" cy="16" r="13" fill="${c}"/><circle cx="16" cy="16" r="8" fill="rgba(0,0,0,0.4)"/><circle cx="16" cy="16" r="3" fill="${c}"/><circle cx="16" cy="16" r="1.5" fill="rgba(255,255,255,0.5)"/>`,
  acc_baton:     (c) => `<rect x="14" y="2" width="4" height="28" rx="2" fill="${c}"/><ellipse cx="16" cy="4" rx="4" ry="2" fill="${c}" opacity="0.6"/>`,
  acc_cape:      (c) => `<path d="M8 4 L16 8 L24 4 L26 28 Q16 32 6 28Z" fill="${c}"/><path d="M8 4 L16 8 L24 4" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>`,
}

const DEFAULT_ICON = (c) => `<circle cx="16" cy="16" r="12" fill="${c}"/>`

function getItemIcon(id, color) {
  const fn = ITEM_ICONS[id] || DEFAULT_ICON
  return fn(color)
}

// ── Canvas walk cycle drawing ─────────────────────────────
function drawFrame(ctx, frame, char = {}, equipped = {}) {
  const skin     = char.skin                               || '#EDB98A'
  const hairCol  = char.hairColor                          || '#2a1a0a'
  const outfit   = equipped.shirt?.color  || char.outfit   || '#1e40af'
  const pants    = equipped.pants?.color                   || '#1e293b'
  const shoe     = equipped.shoes?.color                   || '#0f172a'
  const hairType = char.hair || 'short'
  const hatCol   = equipped.hat?.color   || null
  const hatId    = equipped.hat?.id      || ''
  const accCol   = equipped.accessory?.color || null
  const accId    = equipped.accessory?.id    || ''

  const legA  = [12,-12,-12,12][frame%4]
  const armA  = [-10,10,10,-10][frame%4]
  const bob   = [0,-1,0,-1][frame%4]

  ctx.clearRect(0,0,32,48)

  const save = () => ctx.save()
  const rest = () => ctx.restore()

  function rr(x,y,w,h,r) {
    ctx.beginPath()
    ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r)
    ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h)
    ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r)
    ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y)
    ctx.closePath(); ctx.fill()
  }

  // Shadow
  ctx.fillStyle='rgba(0,0,0,0.2)'
  ctx.beginPath(); ctx.ellipse(16,47,6,2,0,0,Math.PI*2); ctx.fill()

  // ── LAYER 1: BACK accessories (guitar, cape, vinyl — behind body) ──
  if (accCol) {
    save(); ctx.translate(0,bob); ctx.fillStyle=accCol
    if (accId.includes('guitar')) {
      // Guitar neck
      ctx.fillStyle = accCol+'99'; ctx.fillRect(2,8,3,14)
      // Body lower bout
      ctx.fillStyle = accCol
      ctx.beginPath(); ctx.ellipse(6,24,4,5,0.3,0,Math.PI*2); ctx.fill()
      // Body upper bout
      ctx.beginPath(); ctx.ellipse(5,19,3,3.5,0.3,0,Math.PI*2); ctx.fill()
      // Sound hole
      ctx.fillStyle='rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(6,23,1.5,0,Math.PI*2); ctx.fill()
      // Strings
      ctx.strokeStyle='rgba(255,255,255,0.4)'; ctx.lineWidth=0.5
      for(let s=0;s<3;s++){ctx.beginPath();ctx.moveTo(2+s*0.8,8);ctx.lineTo(5+s*0.3,26);ctx.stroke()}
      // Tuning pegs
      ctx.fillStyle=accCol+'bb'; ctx.fillRect(0,7,2,1.5); ctx.fillRect(0,9.5,2,1.5); ctx.fillRect(0,12,2,1.5)
    } else if (accId.includes('cape')) {
      ctx.beginPath(); ctx.moveTo(8,16); ctx.lineTo(3,32); ctx.lineTo(10,30); ctx.lineTo(16,34); ctx.lineTo(22,30); ctx.lineTo(29,32); ctx.lineTo(24,16); ctx.closePath(); ctx.fill()
      ctx.fillStyle='rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.moveTo(8,16); ctx.lineTo(6,22); ctx.lineTo(9,21); ctx.closePath(); ctx.fill()
    } else if (accId.includes('vinyl')) {
      ctx.beginPath(); ctx.arc(4,22,4,0,Math.PI*2); ctx.fill()
      ctx.fillStyle='rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(4,22,2.5,0,Math.PI*2); ctx.fill()
      ctx.fillStyle=accCol; ctx.beginPath(); ctx.arc(4,22,1,0,Math.PI*2); ctx.fill()
    }
    rest()
  }

  // Arms
  save(); ctx.translate(10,19+bob); ctx.rotate(armA*Math.PI/180); ctx.fillStyle=outfit; rr(-2,0,4,10,2); ctx.fillStyle=skin; rr(-2,9,4,4,2); rest()
  save(); ctx.translate(22,19+bob); ctx.rotate(-armA*Math.PI/180); ctx.fillStyle=outfit; rr(-2,0,4,10,2); ctx.fillStyle=skin; rr(-2,9,4,4,2); rest()

  // Torso + collar
  save(); ctx.translate(0,bob); ctx.fillStyle=outfit; rr(10,16,12,14,2)
  ctx.fillStyle='rgba(255,255,255,0.15)'; rr(13,16,6,3,1)
  ctx.fillStyle='rgba(0,0,0,0.1)'; rr(10,16,2,14,1); rest()

  // Neck
  save(); ctx.translate(0,bob); ctx.fillStyle=skin; rr(13,12,6,5,2); rest()

  // Head
  save(); ctx.translate(0,bob)
  ctx.fillStyle=skin; ctx.beginPath(); ctx.roundRect(8,3,16,12,3); ctx.fill()
  // cheeks
  ctx.fillStyle='rgba(255,150,120,0.3)'
  ctx.beginPath(); ctx.ellipse(11,11,2,1.5,0,0,Math.PI*2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(21,11,2,1.5,0,0,Math.PI*2); ctx.fill()
  // eyes
  ctx.fillStyle='white'; rr(10,6,4,3,1); rr(18,6,4,3,1)
  ctx.fillStyle='#1a1a2e'; ctx.beginPath(); ctx.arc(12,7.5,1.2,0,Math.PI*2); ctx.fill()
  ctx.fillStyle='#3b82f6'; ctx.beginPath(); ctx.arc(12,7.5,0.7,0,Math.PI*2); ctx.fill()
  ctx.fillStyle='#1a1a2e'; ctx.beginPath(); ctx.arc(20,7.5,1.2,0,Math.PI*2); ctx.fill()
  ctx.fillStyle='#3b82f6'; ctx.beginPath(); ctx.arc(20,7.5,0.7,0,Math.PI*2); ctx.fill()
  ctx.fillStyle='white'; ctx.beginPath(); ctx.arc(11.4,7,0.4,0,Math.PI*2); ctx.fill()
  ctx.beginPath(); ctx.arc(19.4,7,0.4,0,Math.PI*2); ctx.fill()
  // mouth
  ctx.strokeStyle='rgba(160,80,70,0.8)'; ctx.lineWidth=0.8; ctx.beginPath()
  ctx.moveTo(12,11); ctx.quadraticCurveTo(16,13,20,11); ctx.stroke()

  // Hair
  ctx.fillStyle=hairCol
  if (hairType==='short')  { rr(8,2,16,5,3); ctx.fillStyle='rgba(255,255,255,0.15)'; rr(8,2,5,2,1) }
  if (hairType==='long')   { rr(8,2,16,5,3); rr(8,6,3,9,1); rr(21,6,3,9,1) }
  if (hairType==='curly')  { ctx.beginPath(); ctx.arc(10,5,4,0,Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(16,3,4.5,0,Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(22,5,4,0,Math.PI*2); ctx.fill() }
  if (hairType==='mohawk') { rr(14,-1,4,7,2); rr(8,4,4,3,1); rr(20,4,4,3,1) }
  if (hairType==='bun')    { rr(8,3,16,4,3); ctx.beginPath(); ctx.arc(16,2,4,0,Math.PI*2); ctx.fill() }

  // Hat — drawn OVER hair
  if (hatCol) {
    ctx.fillStyle = hatCol
    if (hatId.includes('crown')) {
      ctx.beginPath(); ctx.moveTo(8,5); ctx.lineTo(8,1); ctx.lineTo(12,4); ctx.lineTo(16,0); ctx.lineTo(20,4); ctx.lineTo(24,1); ctx.lineTo(24,5); ctx.closePath(); ctx.fill()
      rr(8,5,16,3,1)
      ctx.fillStyle='rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(16,0,1.5,0,Math.PI*2); ctx.fill()
    } else if (hatId.includes('tophat')) {
      rr(10,-4,12,8,2); rr(6,4,20,2.5,1)
      ctx.fillStyle='rgba(255,255,255,0.1)'; rr(10,-4,5,2,1)
    } else if (hatId.includes('cowboy')) {
      rr(4,4,24,2.5,1)
      ctx.beginPath(); ctx.arc(16,2,10,Math.PI,0); ctx.fill()
    } else if (hatId.includes('beret')) {
      ctx.beginPath(); ctx.ellipse(16,3,10,5,0,0,Math.PI*2); ctx.fill()
      ctx.fillStyle='rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.ellipse(13,1.5,3,2,0,0,Math.PI*2); ctx.fill()
    } else if (hatId.includes('halo')) {
      // Glow outer
      ctx.strokeStyle=hatCol+'60'; ctx.lineWidth=4
      ctx.beginPath(); ctx.ellipse(16,-3,11,4,0,0,Math.PI*2); ctx.stroke()
      // Main ring
      ctx.strokeStyle=hatCol; ctx.lineWidth=2.5
      ctx.beginPath(); ctx.ellipse(16,-3,10,3.5,0,0,Math.PI*2); ctx.stroke()
      // Fill glow
      ctx.fillStyle=hatCol+'30'
      ctx.beginPath(); ctx.ellipse(16,-3,10,3.5,0,0,Math.PI*2); ctx.fill()
    } else {
      // Generic: beanie/bucket/cap
      rr(8,-1,16,7,5); rr(6,5,20,2.5,1)
      ctx.fillStyle='rgba(255,255,255,0.12)'; rr(8,-1,6,2,2)
    }
  }

  // ── LAYER 2: FRONT accessories (chain, shades, headphones, baton — over outfit/face) ──
  if (accCol && !accId.includes('guitar') && !accId.includes('cape') && !accId.includes('vinyl')) {
    save(); ctx.translate(0,bob); ctx.fillStyle=accCol
    if (accId.includes('shades')) {
      // Lens frames
      ctx.fillStyle=accCol
      rr(9,6.5,5,2.5,1.2); rr(18,6.5,5,2.5,1.2)
      // Dark lenses
      ctx.fillStyle='rgba(0,0,0,0.55)'; rr(9.3,6.7,4.4,2.1,1); rr(18.3,6.7,4.4,2.1,1)
      // Bridge + arms
      ctx.strokeStyle=accCol; ctx.lineWidth=0.9
      ctx.beginPath(); ctx.moveTo(14,7.5); ctx.lineTo(18,7.5); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(9,7.5); ctx.lineTo(7,6.5); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(23,7.5); ctx.lineTo(25,6.5); ctx.stroke()
    } else if (accId.includes('headphones')) {
      ctx.strokeStyle=accCol; ctx.lineWidth=2.2
      ctx.beginPath(); ctx.arc(16,6,9,Math.PI,0); ctx.stroke()
      ctx.fillStyle=accCol; rr(6,5,4,6,2); rr(22,5,4,6,2)
      ctx.fillStyle='rgba(0,0,0,0.3)'; rr(7,6.5,2,3,1); rr(23,6.5,2,3,1)
    } else if (accId.includes('chain')) {
      // Chain links across chest
      ctx.strokeStyle=accCol; ctx.lineWidth=1.5
      for(let i=0;i<5;i++) {
        ctx.beginPath(); ctx.ellipse(11+i*2.4,17,1.2,0.8,0.4,0,Math.PI*2); ctx.stroke()
      }
      // Pendant
      ctx.fillStyle=accCol
      ctx.beginPath(); ctx.arc(16,19.5,1.5,0,Math.PI*2); ctx.fill()
    } else if (accId.includes('camera')) {
      ctx.fillStyle=accCol
      rr(20,18,8,6,1)
      ctx.fillStyle='rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(24,21,2,0,Math.PI*2); ctx.fill()
      ctx.fillStyle='rgba(100,180,255,0.3)'; ctx.beginPath(); ctx.arc(24,21,1.2,0,Math.PI*2); ctx.fill()
      ctx.fillStyle=accCol; rr(21,16,3,3,1)
    } else if (accId.includes('baton')) {
      ctx.fillStyle=accCol
      rr(25,12,3,14,1.5)
      ctx.fillStyle=accCol+'88'; ctx.beginPath(); ctx.ellipse(26.5,13,2.5,1.5,0,0,Math.PI*2); ctx.fill()
    } else {
      // Generic side accessory dot
      ctx.beginPath(); ctx.arc(26,19,2.5,0,Math.PI*2); ctx.fill()
      ctx.fillStyle='rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(25.2,18.2,0.8,0,Math.PI*2); ctx.fill()
    }
    rest()
  }

  rest() // head group

  // Legs
  save(); ctx.translate(13,30); ctx.rotate(legA*Math.PI/180); ctx.fillStyle=pants; rr(-3,0,6,10,2); ctx.fillStyle=shoe; rr(-4,9,7,4,2); rest()
  save(); ctx.translate(19,30); ctx.rotate(-legA*Math.PI/180); ctx.fillStyle=pants; rr(-3,0,6,10,2); ctx.fillStyle=shoe; rr(-3,9,7,4,2); rest()
}

// ── WalkingAvatarCanvas (React component) ─────────────────
export function WalkingAvatarCanvas({ character={}, equippedItems={}, size=64, fps=8 }) {
  const canvasRef = useRef(null)
  const frameRef  = useRef(0)
  const timerRef  = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingEnabled = false

    const tick = () => {
      ctx.clearRect(0,0,32,56)
      ctx.save()
      ctx.translate(0, 7) // shift down 7px so hats/halo have room above head
      drawFrame(ctx, frameRef.current, character, equippedItems)
      ctx.restore()
      frameRef.current = (frameRef.current + 1) % 4
    }
    tick()
    timerRef.current = setInterval(tick, 1000 / fps)
    return () => clearInterval(timerRef.current)
  }, [JSON.stringify(character), JSON.stringify(equippedItems), fps])

  return (
    <canvas
      ref={canvasRef}
      width={32} height={56}
      style={{ width:size, height:size*1.75, imageRendering:'pixelated', display:'block' }}
    />
  )
}

// ── Leaflet map marker — lightweight ──────────────────────
export default function UserAvatarMarker({ position, profile }) {
  const map    = useMap()
  const marker = useRef(null)
  const canvas = useRef(document.createElement('canvas'))
  const frame  = useRef(0)
  const timer  = useRef(null)

  const char     = profile?.character     || {}
  const equipped = profile?.equipped_items || {}
  const color    = equipped.shirt?.color || char.outfit || '#1e40af'
  const username = profile?.username || 'You'

  useEffect(() => {
    const c = canvas.current
    c.width = 32; c.height = 56
    const ctx = c.getContext('2d')
    ctx.imageSmoothingEnabled = false

    // Build marker once
    const div = document.createElement('div')
    div.style.cssText = 'display:flex;flex-direction:column;align-items:center;width:52px'

    const ring = document.createElement('div')
    ring.style.cssText = `position:absolute;top:0;left:50%;transform:translateX(-50%);width:46px;height:46px;border-radius:50%;border:2px solid ${color};animation:upx 2s ease-out infinite;pointer-events:none`
    div.appendChild(ring)

    const img = document.createElement('img')
    img.style.cssText = 'width:48px;height:72px;image-rendering:pixelated;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.6))'
    div.appendChild(img)

    const tag = document.createElement('div')
    tag.textContent = username.slice(0,10)
    tag.style.cssText = `background:rgba(8,8,28,0.9);border:1px solid ${color};color:white;font-size:8px;font-weight:800;padding:2px 7px;border-radius:999px;margin-top:2px;white-space:nowrap;font-family:Poppins,sans-serif;box-shadow:0 0 6px ${color}55;max-width:70px;overflow:hidden;text-overflow:ellipsis`
    div.appendChild(tag)

    if (!document.getElementById('uam-style')) {
      const s = document.createElement('style')
      s.id = 'uam-style'
      s.textContent = '@keyframes upx{0%{transform:translateX(-50%) scale(0.9);opacity:0.7}100%{transform:translateX(-50%) scale(2.2);opacity:0}}'
      document.head.appendChild(s)
    }

    const icon = L.divIcon({ html:div.outerHTML, className:'', iconSize:[52,86], iconAnchor:[26,86] })
    const m = L.marker(position, { icon, zIndexOffset:1000 })
    m.addTo(map)
    marker.current = m

    // Animate at 6fps — lighter than before
    timer.current = setInterval(() => {
      ctx.clearRect(0,0,32,56)
      ctx.save(); ctx.translate(0,7)
      drawFrame(ctx, frame.current, char, equipped)
      ctx.restore()
      frame.current = (frame.current+1)%4
      const el = m.getElement()
      if (el) { const i = el.querySelector('img'); if(i) i.src = c.toDataURL() }
    }, 166)

    return () => { clearInterval(timer.current); if(marker.current) map.removeLayer(marker.current) }
  }, [position?.[0], position?.[1], profile?.username])

  return null
}
