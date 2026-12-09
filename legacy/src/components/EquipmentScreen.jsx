import React, { useState } from 'react'
import { useAuth } from '../lib/AuthContext'
import { getIconSVG } from '../data/itemIcons'
import { WalkingAvatarCanvas } from './map/UserAvatarMarker'
import { useNavigate } from 'react-router-dom'

const STORE_ITEMS = [
  { id:'hat_beanie',     slot:'hat',       name:'Beanie',           emoji:'🧢', color:'#ef4444' },
  { id:'hat_cap',        slot:'hat',       name:'Snapback',         emoji:'🧢', color:'#3b82f6' },
  { id:'hat_cowboy',     slot:'hat',       name:'Cowboy Hat',       emoji:'🤠', color:'#d97706' },
  { id:'hat_tophat',     slot:'hat',       name:'Top Hat',          emoji:'🎩', color:'#1a1a2e' },
  { id:'hat_crown',      slot:'hat',       name:'Crown',            emoji:'👑', color:'#fbbf24' },
  { id:'hat_bucket',     slot:'hat',       name:'Bucket Hat',       emoji:'🪣', color:'#22c55e' },
  { id:'hat_beret',      slot:'hat',       name:'Beret',            emoji:'🎨', color:'#a855f7' },
  { id:'hat_halo',       slot:'hat',       name:'Halo',             emoji:'😇', color:'#fef3c7' },
  { id:'shirt_black',    slot:'shirt',     name:'Black Tee',        emoji:'👕', color:'#1a1a1a' },
  { id:'shirt_band',     slot:'shirt',     name:'Band Tee',         emoji:'👕', color:'#7c3aed' },
  { id:'shirt_flannel',  slot:'shirt',     name:'Flannel',          emoji:'🟥', color:'#dc2626' },
  { id:'shirt_denim',    slot:'shirt',     name:'Denim Jacket',     emoji:'🫐', color:'#1d4ed8' },
  { id:'shirt_leather',  slot:'shirt',     name:'Leather Jacket',   emoji:'🖤', color:'#18181b' },
  { id:'shirt_hoodie',   slot:'shirt',     name:'Hoodie',           emoji:'👕', color:'#64748b' },
  { id:'shirt_neon',     slot:'shirt',     name:'Neon Windbreaker', emoji:'🌈', color:'#ec4899' },
  { id:'shirt_suit',     slot:'shirt',     name:'Suit Jacket',      emoji:'🤵', color:'#1e293b' },
  { id:'pants_black',    slot:'pants',     name:'Black Jeans',      emoji:'👖', color:'#18181b' },
  { id:'pants_ripped',   slot:'pants',     name:'Ripped Jeans',     emoji:'👖', color:'#1e40af' },
  { id:'pants_cargos',   slot:'pants',     name:'Cargo Pants',      emoji:'🟩', color:'#4d7c0f' },
  { id:'pants_plaid',    slot:'pants',     name:'Plaid Trousers',   emoji:'🟧', color:'#c2410c' },
  { id:'pants_leather',  slot:'pants',     name:'Leather Pants',    emoji:'🖤', color:'#292524' },
  { id:'pants_track',    slot:'pants',     name:'Track Pants',      emoji:'👟', color:'#0ea5e9' },
  { id:'shoes_sneaker',  slot:'shoes',     name:'White Sneakers',   emoji:'👟', color:'#f8fafc' },
  { id:'shoes_boots',    slot:'shoes',     name:'Doc Martens',      emoji:'🥾', color:'#292524' },
  { id:'shoes_hightop',  slot:'shoes',     name:'High Tops',        emoji:'👟', color:'#ef4444' },
  { id:'shoes_chelsea',  slot:'shoes',     name:'Chelsea Boots',    emoji:'🥾', color:'#78350f' },
  { id:'shoes_platform', slot:'shoes',     name:'Platforms',        emoji:'👠', color:'#7c3aed' },
  { id:'shoes_slides',   slot:'shoes',     name:'Slides',           emoji:'🩴', color:'#fbbf24' },
  { id:'acc_guitar',     slot:'accessory', name:'Guitar',           emoji:'🎸', color:'#d97706' },
  { id:'acc_chain',      slot:'accessory', name:'Gold Chain',       emoji:'📿', color:'#fbbf24' },
  { id:'acc_shades',     slot:'accessory', name:'Sunglasses',       emoji:'🕶️', color:'#1a1a1a' },
  { id:'acc_headphones', slot:'accessory', name:'Headphones',       emoji:'🎧', color:'#22d3ee' },
  { id:'acc_camera',     slot:'accessory', name:'Camera',           emoji:'📸', color:'#64748b' },
  { id:'acc_vinyl',      slot:'accessory', name:'Vinyl Record',     emoji:'💿', color:'#a855f7' },
  { id:'acc_baton',      slot:'accessory', name:'Glow Stick',       emoji:'🟢', color:'#22c55e' },
  { id:'acc_cape',       slot:'accessory', name:'Cape',             emoji:'🦸', color:'#ec4899' },
]

// Import item icons
const ITEM_ICONS = {
  hat_beanie:    (c) => `<rect x="4" y="8" width="24" height="12" rx="12" fill="${c}"/><rect x="2" y="16" width="28" height="4" rx="2" fill="${c}"/>`,
  hat_cap:       (c) => `<path d="M4 18 Q16 6 28 18 L28 20 L4 20Z" fill="${c}"/><rect x="0" y="18" width="32" height="4" rx="2" fill="${c}"/>`,
  hat_cowboy:    (c) => `<path d="M8 16 Q16 4 24 16" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><rect x="0" y="18" width="32" height="4" rx="2" fill="${c}"/>`,
  hat_tophat:    (c) => `<rect x="8" y="4" width="16" height="16" rx="2" fill="${c}"/><rect x="4" y="18" width="24" height="4" rx="2" fill="${c}"/>`,
  hat_crown:     (c) => `<path d="M4 20 L4 10 L10 16 L16 6 L22 16 L28 10 L28 20Z" fill="${c}"/><rect x="4" y="20" width="24" height="3" rx="1" fill="${c}"/>`,
  hat_bucket:    (c) => `<path d="M6 20 Q6 6 16 6 Q26 6 26 20" fill="${c}"/><rect x="3" y="18" width="26" height="4" rx="2" fill="${c}"/>`,
  hat_beret:     (c) => `<ellipse cx="16" cy="13" rx="13" ry="9" fill="${c}"/><rect x="12" y="6" width="6" height="4" rx="2" fill="${c}"/>`,
  hat_halo:      (c) => `<ellipse cx="16" cy="10" rx="12" ry="4" fill="none" stroke="${c}" stroke-width="3"/><ellipse cx="16" cy="10" rx="12" ry="4" fill="${c}" opacity="0.3"/>`,
  shirt_black:   (c) => `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/>`,
  shirt_band:    (c) => `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><rect x="10" y="14" width="12" height="8" rx="1" fill="rgba(255,255,255,0.15)"/>`,
  shirt_flannel: (c) => `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><line x1="4" y1="16" x2="28" y2="16" stroke="rgba(255,255,255,0.2)" stroke-width="2"/><line x1="16" y1="6" x2="16" y2="28" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>`,
  shirt_denim:   (c) => `<path d="M2 12 L10 6 L16 10 L22 6 L30 12 L28 28 L4 28Z" fill="${c}"/><path d="M10 6 L10 12" stroke="rgba(255,255,255,0.3)" stroke-width="2"/><path d="M22 6 L22 12" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>`,
  shirt_leather: (c) => `<path d="M2 12 L10 6 L16 10 L22 6 L30 12 L28 28 L4 28Z" fill="${c}"/><path d="M8 12 L8 26" stroke="rgba(255,255,255,0.1)" stroke-width="4"/><path d="M24 12 L24 26" stroke="rgba(255,255,255,0.1)" stroke-width="4"/>`,
  shirt_hoodie:  (c) => `<path d="M4 10 L10 6 L16 12 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><path d="M12 6 Q16 12 20 6" fill="${c}" stroke="rgba(255,255,255,0.15)" stroke-width="1.5"/>`,
  shirt_neon:    (c) => `<path d="M2 10 L10 4 L16 10 L22 4 L30 10 L30 28 L2 28Z" fill="${c}"/><path d="M2 10 L10 4 L16 10 L22 4 L30 10" fill="none" stroke="white" stroke-width="1.5" opacity="0.5"/>`,
  shirt_suit:    (c) => `<path d="M4 10 L10 6 L16 10 L22 6 L28 10 L28 28 L4 28Z" fill="${c}"/><path d="M16 10 L13 28 M16 10 L19 28" stroke="rgba(255,255,255,0.25)" stroke-width="1.5"/>`,
  pants_black:   (c) => `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/>`,
  pants_ripped:  (c) => `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/><line x1="8" y1="18" x2="12" y2="24" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/><line x1="20" y1="16" x2="24" y2="22" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>`,
  pants_cargos:  (c) => `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="7" y="17" width="5" height="4" rx="1" fill="rgba(0,0,0,0.25)"/><rect x="20" y="17" width="5" height="4" rx="1" fill="rgba(0,0,0,0.25)"/>`,
  pants_plaid:   (c) => `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/><line x1="6" y1="10" x2="26" y2="10" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/><line x1="16" y1="4" x2="16" y2="30" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>`,
  pants_leather: (c) => `<rect x="5" y="4" width="22" height="10" rx="2" fill="${c}"/><rect x="5" y="12" width="9" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="9" height="18" rx="3" fill="${c}"/>`,
  pants_track:   (c) => `<rect x="6" y="4" width="20" height="10" rx="2" fill="${c}"/><rect x="6" y="12" width="8" height="18" rx="3" fill="${c}"/><rect x="18" y="12" width="8" height="18" rx="3" fill="${c}"/><line x1="7" y1="8" x2="7" y2="28" stroke="rgba(255,255,255,0.3)" stroke-width="2"/><line x1="25" y1="8" x2="25" y2="28" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>`,
  shoes_sneaker: (c) => `<path d="M2 20 Q2 14 10 14 L26 14 Q30 14 30 18 L30 22 Q30 26 26 26 L6 26 Q2 26 2 22Z" fill="${c}"/><rect x="2" y="18" width="28" height="2" fill="rgba(200,200,200,0.5)"/>`,
  shoes_boots:   (c) => `<rect x="6" y="8" width="12" height="18" rx="2" fill="${c}"/><path d="M6 22 Q4 22 2 26 L28 26 Q26 22 18 22Z" fill="${c}"/>`,
  shoes_hightop: (c) => `<rect x="6" y="6" width="12" height="20" rx="2" fill="${c}"/><path d="M6 22 Q4 24 2 26 L28 26 Q26 24 18 22Z" fill="${c}"/><line x1="8" y1="10" x2="16" y2="10" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>`,
  shoes_chelsea: (c) => `<path d="M4 18 Q4 8 12 8 L20 8 Q28 8 28 18 L28 26 Q28 28 26 28 L6 28 Q4 28 4 26Z" fill="${c}"/>`,
  shoes_platform:(c) => `<path d="M2 20 Q2 14 10 14 L26 14 Q30 14 30 18 L30 20 Q30 24 26 24 L6 24 Q2 24 2 20Z" fill="${c}"/><rect x="2" y="24" width="28" height="5" rx="1" fill="${c}" opacity="0.7"/>`,
  shoes_slides:  (c) => `<path d="M2 22 L30 22 L28 26 L4 26Z" fill="${c}"/><rect x="8" y="16" width="16" height="7" rx="8" fill="${c}" opacity="0.8"/>`,
  acc_guitar:    (c) => `<path d="M20 3 Q28 3 28 11 Q28 17 22 19 L16 27 Q12 31 8 27 Q4 23 8 19 L14 13 Q18 7 20 3Z" fill="${c}"/><circle cx="11" cy="23" r="4" fill="${c}" stroke="rgba(0,0,0,0.4)" stroke-width="1.5"/><circle cx="11" cy="23" r="1.5" fill="rgba(255,255,255,0.3)"/><line x1="20" y1="3" x2="26" y2="3" stroke="rgba(255,255,255,0.4)" stroke-width="1.5"/>`,
  acc_chain:     (c) => `<circle cx="8" cy="16" r="3.5" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="16" cy="16" r="3.5" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="24" cy="16" r="3.5" fill="none" stroke="${c}" stroke-width="2.5"/>`,
  acc_shades:    (c) => `<rect x="1" y="11" width="12" height="9" rx="4" fill="${c}"/><rect x="19" y="11" width="12" height="9" rx="4" fill="${c}"/><rect x="13" y="14" width="6" height="2" fill="${c}"/><line x1="1" y1="14" x2="-1" y2="12" stroke="${c}" stroke-width="1.5"/><line x1="31" y1="14" x2="33" y2="12" stroke="${c}" stroke-width="1.5"/>`,
  acc_headphones:(c) => `<path d="M6 17 Q6 4 16 4 Q26 4 26 17" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/><rect x="2" y="14" width="8" height="11" rx="4" fill="${c}"/><rect x="22" y="14" width="8" height="11" rx="4" fill="${c}"/>`,
  acc_camera:    (c) => `<rect x="4" y="10" width="24" height="18" rx="3" fill="${c}"/><circle cx="16" cy="19" r="6" fill="rgba(0,0,0,0.5)"/><circle cx="16" cy="19" r="4" fill="rgba(100,180,255,0.25)"/><circle cx="16" cy="19" r="2" fill="rgba(0,0,0,0.3)"/><rect x="8" y="6" width="8" height="5" rx="2" fill="${c}"/>`,
  acc_vinyl:     (c) => `<circle cx="16" cy="16" r="13" fill="${c}"/><circle cx="16" cy="16" r="9" fill="rgba(0,0,0,0.5)"/><circle cx="16" cy="16" r="4" fill="${c}"/><circle cx="16" cy="16" r="2" fill="rgba(255,255,255,0.4)"/>`,
  acc_baton:     (c) => `<rect x="13" y="2" width="6" height="26" rx="3" fill="${c}"/><ellipse cx="16" cy="5" rx="5" ry="3" fill="${c}" opacity="0.5"/>`,
  acc_cape:      (c) => `<path d="M8 4 L16 8 L24 4 L26 28 Q16 32 6 28Z" fill="${c}"/><path d="M8 4 L16 8 L24 4" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>`,
}

export function ItemIcon({ id, color, size=40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ display:'block' }}
      dangerouslySetInnerHTML={{ __html: getIconSVG(id, color) }}
    />
  )
}

// ── Equipment slot (paper doll style) ────────────────────
function EquipSlot({ label, slot, equipped, onClick }) {
  const item = equipped[slot]
  return (
    <button
      onClick={() => onClick(slot)}
      style={{
        width: 56, height: 56,
        background: item ? `${item.color}18` : 'rgba(255,255,255,0.03)',
        border: `1px solid ${item ? `${item.color}60` : 'rgba(255,255,255,0.1)'}`,
        borderRadius: '0.75rem',
        display: 'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
        cursor:'pointer', gap:2,
        boxShadow: item ? `0 0 12px ${item.color}30, inset 0 1px 0 rgba(255,255,255,0.05)` : 'inset 0 1px 0 rgba(255,255,255,0.03)',
        transition:'all 0.15s',
        position:'relative',
      }}
    >
      {item ? (
        <>
          <ItemIcon id={item.id} color={item.color} size={34} />
          {/* Equipped glow dot */}
          <div style={{ position:'absolute', top:4, right:4, width:6, height:6, borderRadius:'50%', background:'#22d3ee', boxShadow:'0 0 4px #22d3ee' }}/>
        </>
      ) : (
        <>
          <div style={{ fontSize:'1.1rem', opacity:0.25 }}>
            {slot==='hat'?'🎩':slot==='shirt'?'👕':slot==='pants'?'👖':slot==='shoes'?'👟':'🎸'}
          </div>
          <span style={{ fontSize:'7px', color:'rgba(255,255,255,0.2)', fontWeight:700, letterSpacing:'0.05em' }}>{label.toUpperCase()}</span>
        </>
      )}
    </button>
  )
}

// ── Storage grid tab (per category) ──────────────────────
function StorageGrid({ slot, owned, equipped, onEquip, onUnequip }) {
  const items = STORE_ITEMS.filter(i => i.slot === slot)
  const ownedItems = items.filter(i => owned.includes(i.id))
  const lockedItems = items.filter(i => !owned.includes(i.id))

  return (
    <div>
      {ownedItems.length === 0 ? (
        <div style={{ textAlign:'center', padding:'2rem', color:'rgba(255,255,255,0.25)', fontSize:'12px' }}>
          <div style={{ fontSize:'2rem', marginBottom:8, opacity:0.4 }}>
            {slot==='hat'?'🎩':slot==='shirt'?'👕':slot==='pants'?'👖':slot==='shoes'?'👟':'🎸'}
          </div>
          No items in this storage yet
        </div>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(64px, 1fr))', gap:8, marginBottom:12 }}>
          {ownedItems.map(item => {
            const isEquipped = equipped[slot]?.id === item.id
            return (
              <button
                key={item.id}
                onClick={() => isEquipped ? onUnequip(slot) : onEquip(item)}
                title={item.name}
                style={{
                  width:64, height:64,
                  background: isEquipped ? `linear-gradient(135deg,${item.color}30,${item.color}10)` : 'rgba(255,255,255,0.03)',
                  border: `2px solid ${isEquipped ? item.color : 'rgba(255,255,255,0.1)'}`,
                  borderRadius:'0.75rem',
                  display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
                  cursor:'pointer', gap:3,
                  boxShadow: isEquipped ? `0 0 16px ${item.color}40` : 'none',
                  transition:'all 0.15s',
                  position:'relative',
                }}
              >
                {isEquipped && (
                  <div style={{ position:'absolute', top:4, right:4, width:7, height:7, borderRadius:'50%', background:'#22d3ee', boxShadow:'0 0 5px #22d3ee' }}/>
                )}
                <ItemIcon id={item.id} color={item.color} size={38} />
                <span style={{ fontSize:'7px', color: isEquipped ? item.color : 'rgba(255,255,255,0.35)', fontWeight:700, textAlign:'center', lineHeight:1.1, maxWidth:58, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                  {item.name}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Locked items */}
      {lockedItems.length > 0 && (
        <>
          <p style={{ color:'rgba(255,255,255,0.2)', fontSize:'9px', fontWeight:700, letterSpacing:'0.1em', marginBottom:8 }}>LOCKED — BUY IN STORE</p>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(64px, 1fr))', gap:8 }}>
            {lockedItems.map(item => (
              <div key={item.id} title={item.name} style={{ width:64, height:64, background:'rgba(255,255,255,0.02)', border:'1px dashed rgba(255,255,255,0.06)', borderRadius:'0.75rem', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:3, opacity:0.35 }}>
                <div style={{ filter:'grayscale(1)' }}><ItemIcon id={item.id} color={item.color} size={34}/></div>
                <span style={{ fontSize:'7px', color:'rgba(255,255,255,0.3)', fontWeight:700, textAlign:'center', maxWidth:58, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item.name}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ── Main ─────────────────────────────────────────────────
const SLOTS = [
  { key:'hat',       label:'Head',       icon:'🎩' },
  { key:'shirt',     label:'Top',        icon:'👕' },
  { key:'pants',     label:'Bottom',     icon:'👖' },
  { key:'shoes',     label:'Feet',       icon:'👟' },
  { key:'accessory', label:'Accessory',  icon:'🎸' },
]

export default function EquipmentScreen({ onClose }) {
  const { profile, updateProfile } = useAuth()
  const navigate = useNavigate()
  const [activeStorage, setActiveStorage] = useState('hat')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const equipped = profile?.equipped_items || {}
  const owned    = profile?.owned_items    || []
  const char     = profile?.character      || {}

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2000) }

  const handleEquip = async (item) => {
    setSaving(true)
    const newEquipped = { ...equipped, [item.slot]: { id:item.id, name:item.name, color:item.color, emoji:item.emoji } }
    await updateProfile({ equipped_items: newEquipped })
    setSaving(false)
    showToast(`✓ ${item.name} equipped!`)
  }

  const handleUnequip = async (slot) => {
    setSaving(true)
    const newEquipped = { ...equipped }
    delete newEquipped[slot]
    await updateProfile({ equipped_items: newEquipped })
    setSaving(false)
    showToast('Item removed')
  }

  const handleSlotClick = (slot) => {
    setActiveStorage(slot)
    if (equipped[slot]) handleUnequip(slot)
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:0 }}>

      {toast && <div className="toast" style={{ background:'linear-gradient(135deg,#22d3ee,#3b82f6)', color:'white' }}>{toast}</div>}

      {/* ── TOP: Paper doll + equip slots ── */}
      <div style={{
        background:'rgba(8,8,24,0.95)',
        border:'1px solid rgba(34,211,238,0.2)',
        borderRadius:'1.25rem',
        padding:'16px',
        marginBottom:12,
        display:'flex',
        gap:16,
        alignItems:'center',
      }}>
        {/* Equipment slots only — no duplicate avatar here */}
        <div style={{ flex:1 }}>
          <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'9px', fontWeight:700, letterSpacing:'0.12em', marginBottom:10 }}>EQUIPPED GEAR — TAP TO REMOVE</p>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
            {SLOTS.map(s => (
              <EquipSlot
                key={s.key}
                label={s.label}
                slot={s.key}
                equipped={equipped}
                onClick={(slot) => { setActiveStorage(slot); if(equipped[slot]) handleUnequip(slot) }}
              />
            ))}
            {/* Go to store button */}
            <button
              onClick={() => { onClose?.(); navigate('/store') }}
              style={{ width:56, height:56, background:'linear-gradient(135deg,rgba(34,211,238,0.15),rgba(59,130,246,0.15))', border:'1px solid rgba(34,211,238,0.3)', borderRadius:'0.75rem', color:'#22d3ee', fontWeight:800, fontSize:'10px', cursor:'pointer', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:2 }}
            >
              <span style={{ fontSize:'1.1rem' }}>🛍️</span>
              <span>SHOP</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── BOTTOM: Storage grids ── */}
      <div style={{
        background:'rgba(8,8,24,0.95)',
        border:'1px solid rgba(34,211,238,0.2)',
        borderRadius:'1.25rem',
        overflow:'hidden',
      }}>
        {/* Storage tab bar */}
        <div style={{ display:'flex', borderBottom:'1px solid rgba(255,255,255,0.06)', background:'rgba(0,0,0,0.3)' }}>
          {SLOTS.map(s => {
            const ownedCount = STORE_ITEMS.filter(i => i.slot===s.key && owned.includes(i.id)).length
            return (
              <button
                key={s.key}
                onClick={() => setActiveStorage(s.key)}
                style={{
                  flex:1, padding:'10px 4px',
                  background: activeStorage===s.key ? 'rgba(34,211,238,0.12)' : 'transparent',
                  borderBottom: activeStorage===s.key ? '2px solid #22d3ee' : '2px solid transparent',
                  border:'none', cursor:'pointer',
                  display:'flex', flexDirection:'column', alignItems:'center', gap:2,
                  transition:'all 0.15s',
                }}
              >
                <span style={{ fontSize:'1rem' }}>{s.icon}</span>
                <span style={{ fontSize:'8px', fontWeight:700, color: activeStorage===s.key ? '#22d3ee' : 'rgba(255,255,255,0.3)', letterSpacing:'0.05em' }}>{s.label.toUpperCase()}</span>
                {ownedCount > 0 && <div style={{ width:14, height:14, borderRadius:'50%', background:'rgba(34,211,238,0.2)', fontSize:'8px', fontWeight:800, color:'#22d3ee', display:'flex', alignItems:'center', justifyContent:'center' }}>{ownedCount}</div>}
              </button>
            )
          })}
        </div>

        {/* Storage content */}
        <div style={{ padding:'14px', maxHeight:320, overflowY:'auto' }} className="no-scrollbar">
          <StorageGrid
            slot={activeStorage}
            owned={owned}
            equipped={equipped}
            onEquip={handleEquip}
            onUnequip={handleUnequip}
          />
        </div>
      </div>
    </div>
  )
}
