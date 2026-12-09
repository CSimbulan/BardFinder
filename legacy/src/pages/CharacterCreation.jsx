import React, { useState, useEffect } from 'react'
import { useAuth } from '../lib/AuthContext'
import { useNavigate, useSearchParams, Navigate } from 'react-router-dom'
import { getIconSVG } from '../data/itemIcons'
import { WalkingAvatarCanvas } from '../components/map/UserAvatarMarker'
import EquipmentScreen from '../components/EquipmentScreen'

// ── Constants ─────────────────────────────────────────────
const SKIN_TONES   = ['#FFDBB4','#EDB98A','#D08B5B','#AE5D29','#694D3D','#F8D5C2']
const HAIR_COLORS  = ['#1a1a1a','#4a3728','#8B5E3C','#C4A44A','#E8C766','#D4607A','#7B4EA0','#22d3ee','#ec4899','#ffffff']
const HAIR_STYLES  = [
  { id:'short',  label:'Short',  emoji:'💇' },
  { id:'long',   label:'Long',   emoji:'👩' },
  { id:'curly',  label:'Curly',  emoji:'🌀' },
  { id:'mohawk', label:'Mohawk', emoji:'🤘' },
  { id:'bun',    label:'Bun',    emoji:'🎀' },
  { id:'bald',   label:'Bald',   emoji:'🧑‍🦲' },
]
const OUTFIT_COLORS = ['#1a1a2e','#16213e','#0f3460','#533483','#e94560','#f5a623','#22d3ee','#2ecc71','#e74c3c','#ffffff']

const VIBES = [
  { id:'rock',        label:'Rock',        emoji:'🎸', color:'#ef4444' },
  { id:'jazz',        label:'Jazz',        emoji:'🎷', color:'#f59e0b' },
  { id:'electronic',  label:'Electronic',  emoji:'🎧', color:'#a855f7' },
  { id:'indie',       label:'Indie',       emoji:'🎻', color:'#22d3ee' },
  { id:'punk',        label:'Punk',        emoji:'🤘', color:'#ec4899' },
  { id:'folk',        label:'Folk',        emoji:'🪕', color:'#84cc16' },
  { id:'hip_hop',     label:'Hip Hop',     emoji:'🎤', color:'#f97316' },
  { id:'blues',       label:'Blues',       emoji:'🎺', color:'#3b82f6' },
  { id:'reggae',      label:'Reggae',      emoji:'🌿', color:'#22c55e' },
  { id:'metal',       label:'Metal',       emoji:'🔥', color:'#6b7280' },
  { id:'classical',   label:'Classical',   emoji:'🎼', color:'#e879f9' },
  { id:'country',     label:'Country',     emoji:'🤠', color:'#d97706' },
  { id:'dream_pop',   label:'Dream Pop',   emoji:'☁️', color:'#c084fc' },
  { id:'prog_metal',  label:'Prog Metal',  emoji:'⚡', color:'#475569' },
  { id:'math_rock',   label:'Math Rock',   emoji:'🧮', color:'#0ea5e9' },
  { id:'shoegaze',    label:'Shoegaze',    emoji:'👟', color:'#6366f1' },
  { id:'other',       label:'Other...',    emoji:'✏️', color:'#64748b' },
]

// All store items — must match Store.jsx exactly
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

const ITEM_ICONS_SVG = {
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

const BAD_WORDS = [
  'fuck','shit','ass','bitch','cunt','dick','cock','pussy','fag','faggot',
  'nigger','nigga','kike','chink','spic','wetback','gook','cracker','whore',
  'slut','retard','tranny','dyke','bastard','piss','twat','wop','heeb','jap',
].map(w => w.toLowerCase())

function containsBadWord(text) {
  const lower = text.toLowerCase().replace(/[^a-z0-9\s]/g,'')
  return BAD_WORDS.some(bad => lower.includes(bad))
}

// ── Shared sub-components ─────────────────────────────────
const Section = ({ label, children }) => (
  <div style={{ marginBottom:18 }}>
    <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', marginBottom:8 }}>{label}</p>
    {children}
  </div>
)

const ColorRow = ({ colors, selected, onSelect }) => (
  <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
    {colors.map(c => (
      <button key={c} onClick={() => onSelect(c)} style={{ width:30, height:30, borderRadius:'50%', background:c, border: selected===c ? '3px solid white' : '2px solid rgba(255,255,255,0.15)', cursor:'pointer', outline:'none', boxShadow: selected===c ? `0 0 0 2px rgba(34,211,238,0.6)` : 'none', transform: selected===c ? 'scale(1.2)' : 'scale(1)', transition:'all 0.15s' }} />
    ))}
  </div>
)

// ── Customise Look panel (shared between creation + edit) ──
function CustomiseLook({ skin, setSkin, hair, setHair, hairColor, setHairColor, outfit, setOutfit, vibe, setVibe, customGenre, setCustomGenre, customError, setCustomError, showCustom, setShowCustom }) {

  const handleVibeSelect = (v) => {
    if (v.id === 'other') { setShowCustom(true) }
    else { setVibe(v.id); setShowCustom(false) }
  }

  const handleCustom = (val) => {
    setCustomGenre(val)
    setCustomError(containsBadWord(val) ? 'That genre name isn\'t allowed!' : '')
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:0 }}>
      <Section label="SKIN TONE">
        <ColorRow colors={SKIN_TONES} selected={skin} onSelect={setSkin} />
      </Section>

      <Section label="HAIR STYLE">
        <div style={{ display:'flex', flexWrap:'wrap', gap:7 }}>
          {HAIR_STYLES.map(h => (
            <button key={h.id} onClick={() => setHair(h.id)} style={{ padding:'5px 12px', borderRadius:999, fontSize:'11px', fontWeight:700, border:'1px solid', cursor:'pointer', background: hair===h.id ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(255,255,255,0.05)', color: hair===h.id ? 'white' : 'rgba(255,255,255,0.5)', borderColor: hair===h.id ? '#22d3ee' : 'rgba(255,255,255,0.1)', transition:'all 0.15s' }}>
              {h.emoji} {h.label}
            </button>
          ))}
        </div>
      </Section>

      {hair !== 'bald' && (
        <Section label="HAIR COLOR">
          <ColorRow colors={HAIR_COLORS} selected={hairColor} onSelect={setHairColor} />
        </Section>
      )}

      <Section label="OUTFIT COLOR">
        <ColorRow colors={OUTFIT_COLORS} selected={outfit} onSelect={setOutfit} />
      </Section>

      <Section label="YOUR VIBE">
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8 }}>
          {VIBES.map(v => {
            const isOther = v.id === 'other'
            const selected = isOther ? showCustom : (vibe===v.id && !showCustom)
            return (
              <button key={v.id} onClick={() => handleVibeSelect(v)} style={{ padding:'10px 6px', borderRadius:'0.875rem', cursor:'pointer', textAlign:'center', background: selected ? `${v.color}22` : 'rgba(255,255,255,0.04)', border:`2px solid ${selected ? v.color : 'rgba(255,255,255,0.07)'}`, transition:'all 0.15s', boxShadow: selected ? `0 0 14px ${v.color}40` : 'none' }}>
                <div style={{ fontSize:'1.2rem', marginBottom:3 }}>{v.emoji}</div>
                <p style={{ color: selected ? v.color : 'rgba(255,255,255,0.5)', fontWeight:700, margin:0, fontSize:'10px' }}>{v.label}</p>
              </button>
            )
          })}
        </div>
        {showCustom && (
          <div style={{ marginTop:10 }}>
            <input className="dark-input" placeholder="e.g. Afrobeats, Shoegaze..." value={customGenre} onChange={e => handleCustom(e.target.value)} maxLength={30} autoFocus />
            {customError ? <p style={{ color:'#fca5a5', fontSize:'11px', marginTop:5 }}>⚠️ {customError}</p> : <p style={{ color:'rgba(255,255,255,0.2)', fontSize:'10px', marginTop:5 }}>Keep it clean!</p>}
          </div>
        )}
      </Section>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════
// FIRST-TIME CREATION WIZARD (only shown on first sign-up)
// ═══════════════════════════════════════════════════════════
function CreationWizard({ onSave }) {
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [nameError, setNameError] = useState('')
  const [skin, setSkin] = useState(SKIN_TONES[0])
  const [hair, setHair] = useState('short')
  const [hairColor, setHairColor] = useState(HAIR_COLORS[0])
  const [outfit, setOutfit] = useState(OUTFIT_COLORS[0])
  const [vibe, setVibe] = useState('rock')
  const [customGenre, setCustomGenre] = useState('')
  const [customError, setCustomError] = useState('')
  const [showCustom, setShowCustom] = useState(false)

  const handleNameChange = (val) => {
    setDisplayName(val)
    setNameError(containsBadWord(val) ? 'Please choose an appropriate name!' : '')
  }

  const canProceed0 = displayName.trim().length > 0 && !nameError
  const canSave = canProceed0 && (!showCustom || (customGenre.trim().length > 0 && !customError))

  const handleSave = async () => {
    if (!canSave) return
    setSaving(true)
    const finalVibe = showCustom ? customGenre.trim().toLowerCase() : vibe
    await onSave({ username: displayName.trim(), character: { skin, hair, hairColor, outfit, vibe: finalVibe }, character_created: true })
    setSaving(false)
  }

  const stepTitles = ['Name Your Bard','Customize Your Look']
  const stepEmojis = ['✍️','🎨']

  return (
    <div style={{ minHeight:'100vh', background:'radial-gradient(ellipse at 50% 0%,#1e3a5f 0%,#0f172a 50%,#0a0a1e 100%)', padding:'1.5rem 1rem 6rem', display:'flex', flexDirection:'column', alignItems:'center' }}>
      <div style={{ textAlign:'center', marginBottom:20, width:'100%', maxWidth:460 }}>
        <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'11px', fontWeight:700, letterSpacing:'0.15em', marginBottom:4 }}>WELCOME TO BARDFINDER</p>
        <h1 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.6rem', margin:'0 0 14px' }}>
          {stepEmojis[step]} {stepTitles[step]}
        </h1>
        <div style={{ display:'flex', justifyContent:'center', gap:8 }}>
          {[0,1].map(s => <div key={s} style={{ width: s===step ? 24 : 8, height:8, borderRadius:999, background: s<=step ? '#22d3ee' : 'rgba(255,255,255,0.15)', transition:'all 0.3s' }} />)}
        </div>
      </div>

      <div style={{ width:'100%', maxWidth:460, display:'flex', flexDirection:'column', gap:14 }}>
        {/* Live avatar preview */}
        <div style={{ display:'flex', justifyContent:'center' }}>
          <div className="avatar-frame" style={{ padding:'16px 28px', display:'flex', flexDirection:'column', alignItems:'center', gap:6 }}>
            <WalkingAvatarCanvas character={{ skin, hair, hairColor, outfit, vibe }} size={72} fps={8} />
            <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'9px', fontWeight:700, letterSpacing:'0.1em', margin:0 }}>PREVIEW</p>
          </div>
        </div>

        {/* Step 0: Name */}
        {step === 0 && (
          <div className="glow-card" style={{ padding:'1.25rem' }}>
            <p style={{ color:'rgba(255,255,255,0.5)', fontSize:'13px', marginBottom:14, lineHeight:1.6 }}>
              Choose a display name — this is what other players see. Your real name stays private.
            </p>
            <input className="dark-input" placeholder="e.g. NightCrawler, QueenWest, JazzHunter..." value={displayName} onChange={e => handleNameChange(e.target.value)} maxLength={24} autoFocus />
            {nameError && <p style={{ color:'#fca5a5', fontSize:'12px', marginTop:6 }}>⚠️ {nameError}</p>}
            <p style={{ color:'rgba(255,255,255,0.2)', fontSize:'11px', marginTop:6 }}>{displayName.length}/24</p>
            <div style={{ marginTop:12, padding:'10px 14px', background:'rgba(34,211,238,0.06)', border:'1px solid rgba(34,211,238,0.15)', borderRadius:'0.75rem' }}>
              <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0, lineHeight:1.5 }}>
                🔒 Email and real name are never shown. Friends connect via your display name or friend code.
              </p>
            </div>
          </div>
        )}

        {/* Step 1: Look + Vibe */}
        {step === 1 && (
          <div className="glow-card" style={{ padding:'1.25rem' }}>
            <CustomiseLook skin={skin} setSkin={setSkin} hair={hair} setHair={setHair} hairColor={hairColor} setHairColor={setHairColor} outfit={outfit} setOutfit={setOutfit} vibe={vibe} setVibe={setVibe} customGenre={customGenre} setCustomGenre={setCustomGenre} customError={customError} setCustomError={setCustomError} showCustom={showCustom} setShowCustom={setShowCustom} />
          </div>
        )}

        {/* Nav buttons */}
        <div style={{ display:'flex', gap:10 }}>
          {step > 0 && (
            <button onClick={() => setStep(s => s-1)} style={{ flex:1, padding:'13px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:999, color:'rgba(255,255,255,0.7)', fontWeight:700, fontSize:'14px', cursor:'pointer' }}>← Back</button>
          )}
          {step < 1 ? (
            <button onClick={() => setStep(1)} disabled={!canProceed0} style={{ flex:2, padding:'13px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', opacity: !canProceed0 ? 0.4 : 1, boxShadow:'0 4px 16px rgba(34,211,238,0.3)', fontFamily:'Poppins,sans-serif' }}>
              Next →
            </button>
          ) : (
            <button onClick={handleSave} disabled={saving || !canSave} style={{ flex:2, padding:'13px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', opacity: !canSave ? 0.4 : 1, boxShadow:'0 4px 16px rgba(34,211,238,0.3)', fontFamily:'Poppins,sans-serif' }}>
              {saving ? 'Creating...' : '🎵 Enter BardFinder'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}


// getIconSVG imported from ../data/itemIcons


// ═══════════════════════════════════════════════════════════
// EDIT CHARACTER (MapleStory/Diablo2 inspired)
// Character centred top, equipment slots below it, storage grid at bottom
// ═══════════════════════════════════════════════════════════
export function EditCharacter({ profile, onSave, onCancel }) {
  const { updateProfile } = useAuth()
  const char = profile?.character || {}
  const [skin,       setSkin]       = useState(char.skin      || SKIN_TONES[0])
  const [hair,       setHair]       = useState(char.hair      || 'short')
  const [hairColor,  setHairColor]  = useState(char.hairColor || HAIR_COLORS[0])
  const [outfit,     setOutfit]     = useState(char.outfit    || OUTFIT_COLORS[0])
  const [vibe,       setVibe]       = useState(char.vibe      || 'rock')
  const [customGenre, setCustomGenre] = useState('')
  const [customError, setCustomError] = useState('')
  const [showCustom, setShowCustom]   = useState(false)
  const [activeTab, setActiveTab]   = useState('look')
  const [activeStorage, setActiveStorage] = useState('hat')
  const [saving, setSaving]         = useState(false)
  const [toast, setToast]           = useState(null)

  const equipped    = profile?.equipped_items || {}
  const owned       = profile?.owned_items    || []
  const [equippedLocal, setEquippedLocal] = useState({ ...equipped })

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2000) }

  const previewCharacter = { skin, hair, hairColor, outfit, vibe }

  const handleSave = async () => {
    setSaving(true)
    const finalVibe = showCustom ? customGenre.trim().toLowerCase() : vibe
    await onSave({ character: { skin, hair, hairColor, outfit, vibe: finalVibe } })
    setSaving(false)
  }

  const handleRevert = () => {
    setSkin(char.skin || SKIN_TONES[0])
    setHair(char.hair || 'short')
    setHairColor(char.hairColor || HAIR_COLORS[0])
    setOutfit(char.outfit || OUTFIT_COLORS[0])
    setVibe(char.vibe || 'rock')
    setShowCustom(false); setCustomGenre('')
  }

  const handleEquip = async (item) => {
    const newEq = { ...equippedLocal, [item.slot]: { id:item.id, name:item.name, color:item.color, emoji:item.emoji } }
    setEquippedLocal(newEq)
    await updateProfile({ equipped_items: newEq })
    showToast(`✓ ${item.name} equipped!`)
  }

  const handleUnequip = async (slot) => {
    const newEq = { ...equippedLocal }
    delete newEq[slot]
    setEquippedLocal(newEq)
    await updateProfile({ equipped_items: newEq })
    showToast('Item removed')
  }

  const SLOT_INFO = [
    { key:'hat',       label:'HEAD',        icon:'🎩' },
    { key:'shirt',     label:'TOP',         icon:'👕' },
    { key:'pants',     label:'BOTTOM',      icon:'👖' },
    { key:'shoes',     label:'FEET',        icon:'👟' },
    { key:'accessory', label:'ACCESSORY',   icon:'🎸' },
  ]

  const slotStyle = (slot) => {
    const item = equippedLocal[slot]
    const active = activeStorage === slot
    return {
      width: 52, height: 52,
      background: item ? `${item.color}22` : active ? 'rgba(34,211,238,0.1)' : 'rgba(255,255,255,0.03)',
      border: `2px solid ${item ? `${item.color}80` : active ? 'rgba(34,211,238,0.5)' : 'rgba(255,255,255,0.1)'}`,
      borderRadius: '0.75rem',
      display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
      cursor:'pointer', gap:2, transition:'all 0.15s',
      boxShadow: item ? `0 0 14px ${item.color}30` : 'none',
      position:'relative',
    }
  }

  return (
    <div style={{ minHeight:'100vh', background:'#0a0a1e', paddingBottom:'2rem' }}>
      {toast && <div className="toast" style={{ background:'linear-gradient(135deg,#22d3ee,#3b82f6)', color:'white' }}>{toast}</div>}

      {/* ── HEADER ── */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 1rem', borderBottom:'1px solid rgba(255,255,255,0.06)', background:'rgba(10,10,30,0.95)', backdropFilter:'blur(16px)', position:'sticky', top:0, zIndex:50 }}>
        <button onClick={onCancel} style={{ background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:999, padding:'6px 14px', color:'rgba(255,255,255,0.6)', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>← Back</button>
        <h1 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.1rem', margin:0 }}>Edit Character</h1>
        <button onClick={handleSave} disabled={saving} style={{ background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, padding:'6px 16px', color:'white', fontWeight:800, fontSize:'13px', cursor:'pointer', opacity:saving?0.6:1 }}>
          {saving ? 'Saving...' : 'Save ✓'}
        </button>
      </div>

      <div style={{ maxWidth:480, margin:'0 auto', padding:'0 1rem' }}>

        {/* ── CHARACTER STAGE — centred, large ── */}
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', padding:'20px 0 8px', position:'relative' }}>
          {/* Dark stage */}
          <div style={{ position:'relative', background:'radial-gradient(ellipse at 50% 70%, rgba(34,211,238,0.08) 0%, rgba(10,10,30,0) 70%)', width:'100%', display:'flex', justifyContent:'center', paddingBottom:8 }}>
            <WalkingAvatarCanvas character={previewCharacter} equippedItems={equippedLocal} size={120} fps={8} />
            {/* Ground shadow */}
            <div style={{ position:'absolute', bottom:0, width:80, height:10, borderRadius:'50%', background:'rgba(0,0,0,0.4)', filter:'blur(6px)' }}/>
          </div>

          {/* Revert button */}
          <button onClick={handleRevert} style={{ marginTop:6, background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:999, padding:'4px 14px', color:'rgba(255,255,255,0.4)', fontWeight:700, fontSize:'11px', cursor:'pointer' }}>
            ↩ Revert Look
          </button>
        </div>

        {/* ── EQUIPMENT SLOTS (paper doll row under character) ── */}
        <div style={{ background:'rgba(8,8,24,0.9)', border:'1px solid rgba(34,211,238,0.15)', borderRadius:'1.25rem', padding:'12px 14px', marginBottom:12 }}>
          <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'9px', fontWeight:700, letterSpacing:'0.15em', margin:'0 0 10px', textAlign:'center' }}>EQUIPPED — TAP SLOT TO CHANGE</p>
          <div style={{ display:'flex', justifyContent:'center', gap:10 }}>
            {SLOT_INFO.map(s => {
              const item = equippedLocal[s.key]
              return (
                <button key={s.key} onClick={() => { setActiveTab('clothes'); setActiveStorage(s.key) }} style={slotStyle(s.key)}>
                  {item ? (
                    <>
                      <svg width={34} height={34} viewBox="0 0 32 32" dangerouslySetInnerHTML={{ __html: getIconSVG(item.id, item.color) }} />
                      <div style={{ position:'absolute', top:3, right:3, width:6, height:6, borderRadius:'50%', background:'#22d3ee', boxShadow:'0 0 4px #22d3ee' }}/>
                    </>
                  ) : (
                    <>
                      <span style={{ fontSize:'1.1rem', opacity:0.2 }}>{s.icon}</span>
                      <span style={{ fontSize:'7px', color:'rgba(255,255,255,0.2)', fontWeight:700 }}>{s.label}</span>
                    </>
                  )}
                </button>
              )
            })}
          </div>
          {/* Slot labels below */}
          <div style={{ display:'flex', justifyContent:'center', gap:10, marginTop:5 }}>
            {SLOT_INFO.map(s => (
              <div key={s.key} style={{ width:52, textAlign:'center' }}>
                <span style={{ fontSize:'7px', color: activeStorage===s.key && activeTab==='clothes' ? '#22d3ee' : 'rgba(255,255,255,0.2)', fontWeight:700, letterSpacing:'0.05em' }}>{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── TABS: Look vs Clothes ── */}
        <div style={{ display:'flex', gap:8, marginBottom:12 }}>
          {[['look','🎨 Change Look'],['clothes','👕 Change Clothes']].map(([t,label]) => (
            <button key={t} onClick={() => setActiveTab(t)} style={{ flex:1, padding:'10px', borderRadius:'1rem', fontWeight:700, fontSize:'13px', border:'1px solid', cursor:'pointer', background:activeTab===t?'linear-gradient(135deg,#22d3ee,#3b82f6)':'rgba(10,10,30,0.7)', color:activeTab===t?'white':'rgba(255,255,255,0.5)', borderColor:activeTab===t?'#22d3ee':'rgba(255,255,255,0.1)', fontFamily:'Poppins,sans-serif' }}>
              {label}
            </button>
          ))}
        </div>

        {/* ── LOOK PANEL ── */}
        {activeTab === 'look' && (
          <div className="glow-card" style={{ padding:'1.25rem' }}>
            <CustomiseLook skin={skin} setSkin={setSkin} hair={hair} setHair={setHair} hairColor={hairColor} setHairColor={setHairColor} outfit={outfit} setOutfit={setOutfit} vibe={vibe} setVibe={setVibe} customGenre={customGenre} setCustomGenre={setCustomGenre} customError={customError} setCustomError={setCustomError} showCustom={showCustom} setShowCustom={setShowCustom} />
          </div>
        )}

        {/* ── CLOTHES / STORAGE PANEL ── */}
        {activeTab === 'clothes' && (
          <div style={{ background:'rgba(8,8,24,0.95)', border:'1px solid rgba(34,211,238,0.2)', borderRadius:'1.25rem', overflow:'hidden' }}>
            {/* Storage tabs */}
            <div style={{ display:'flex', borderBottom:'1px solid rgba(255,255,255,0.06)', background:'rgba(0,0,0,0.3)' }}>
              {SLOT_INFO.map(s => {
                const ownedCount = STORE_ITEMS.filter(i => i.slot===s.key && owned.includes(i.id)).length
                return (
                  <button key={s.key} onClick={() => setActiveStorage(s.key)} style={{ flex:1, padding:'10px 4px', background:activeStorage===s.key?'rgba(34,211,238,0.12)':'transparent', borderBottom:activeStorage===s.key?'2px solid #22d3ee':'2px solid transparent', border:'none', cursor:'pointer', display:'flex', flexDirection:'column', alignItems:'center', gap:2, transition:'all 0.15s' }}>
                    <span style={{ fontSize:'1rem' }}>{s.icon}</span>
                    <span style={{ fontSize:'8px', fontWeight:700, color:activeStorage===s.key?'#22d3ee':'rgba(255,255,255,0.3)', letterSpacing:'0.05em' }}>{s.label}</span>
                    {ownedCount > 0 && <div style={{ width:14, height:14, borderRadius:'50%', background:'rgba(34,211,238,0.2)', fontSize:'8px', fontWeight:800, color:'#22d3ee', display:'flex', alignItems:'center', justifyContent:'center' }}>{ownedCount}</div>}
                  </button>
                )
              })}
            </div>

            {/* Items grid */}
            <div style={{ padding:'12px', maxHeight:320, overflowY:'auto' }} className="no-scrollbar">
              {(() => {
                const slotItems = STORE_ITEMS.filter(i => i.slot === activeStorage)
                const ownedItems = slotItems.filter(i => owned.includes(i.id))
                const locked = slotItems.filter(i => !owned.includes(i.id))
                return (
                  <>
                    {ownedItems.length === 0 && (
                      <div style={{ textAlign:'center', padding:'1.5rem', color:'rgba(255,255,255,0.25)', fontSize:'12px' }}>
                        <div style={{ fontSize:'2rem', marginBottom:6, opacity:0.3 }}>{SLOT_INFO.find(s=>s.key===activeStorage)?.icon}</div>
                        Nothing in this storage yet
                      </div>
                    )}
                    {ownedItems.length > 0 && (
                      <>
                        <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'9px', fontWeight:700, letterSpacing:'0.1em', marginBottom:8 }}>OWNED</p>
                        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(68px,1fr))', gap:8, marginBottom:12 }}>
                          {ownedItems.map(item => {
                            const isEq = equippedLocal[item.slot]?.id === item.id
                            return (
                              <button key={item.id} onClick={() => isEq ? handleUnequip(item.slot) : handleEquip(item)} title={item.name} style={{ height:72, background:isEq?`linear-gradient(135deg,${item.color}30,${item.color}10)`:'rgba(255,255,255,0.03)', border:`2px solid ${isEq?item.color:'rgba(255,255,255,0.08)'}`, borderRadius:'0.875rem', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', cursor:'pointer', gap:4, boxShadow:isEq?`0 0 16px ${item.color}40`:'none', transition:'all 0.15s', position:'relative' }}>
                                {isEq && <div style={{ position:'absolute', top:4, right:4, width:7, height:7, borderRadius:'50%', background:'#22d3ee', boxShadow:'0 0 5px #22d3ee' }}/>}
                                <svg width={38} height={38} viewBox="0 0 32 32" dangerouslySetInnerHTML={{ __html: getIconSVG(item.id, item.color) }} />
                                <span style={{ fontSize:'7px', color:isEq?item.color:'rgba(255,255,255,0.4)', fontWeight:700, textAlign:'center', maxWidth:64, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', lineHeight:1 }}>{item.name}</span>
                              </button>
                            )
                          })}
                        </div>
                      </>
                    )}
                    {locked.length > 0 && (
                      <>
                        <p style={{ color:'rgba(255,255,255,0.15)', fontSize:'9px', fontWeight:700, letterSpacing:'0.1em', marginBottom:8 }}>LOCKED — BUY IN STORE</p>
                        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(68px,1fr))', gap:8 }}>
                          {locked.map(item => (
                            <div key={item.id} style={{ height:72, background:'rgba(255,255,255,0.02)', border:'1px dashed rgba(255,255,255,0.06)', borderRadius:'0.875rem', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:4, opacity:0.3 }}>
                              <div style={{ filter:'grayscale(1)' }}>
                                <svg width={34} height={34} viewBox="0 0 32 32" dangerouslySetInnerHTML={{ __html: getIconSVG(item.id, item.color) }} />
                              </div>
                              <span style={{ fontSize:'7px', color:'rgba(255,255,255,0.3)', fontWeight:700, textAlign:'center', maxWidth:64, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item.name}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )
              })()}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}


// ═══════════════════════════════════════════════════════════
// MAIN EXPORT
// ═══════════════════════════════════════════════════════════
export default function CharacterCreationPage() {
  const { profile, updateProfile } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isEditing = searchParams.get('edit') === 'true'

  // Wait for profile to load before deciding what to show
  if (profile === undefined || profile === null) return null

  const handleSave = async (data) => {
    await updateProfile(data)
    navigate(isEditing ? '/profile' : '/')
  }

  const handleCancel = () => navigate('/profile')

  // Already has a character and not in edit mode — go home
  if (profile?.character_created && !isEditing) {
    return <Navigate to="/" replace />
  }

  // First time — show creation wizard
  if (!profile?.character_created) {
    return <CreationWizard onSave={handleSave} />
  }

  // Edit mode — show character editor
  return <EditCharacter profile={profile} onSave={handleSave} onCancel={handleCancel} />
}
