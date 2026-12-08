import React, { useState, useEffect } from 'react'
import { useAuth } from '../lib/AuthContext'
import CityAvatar from '../components/CityAvatar'
import { soundBuy, soundTap } from '../lib/sounds'
import UpgradeModal, { LockedFeaturesBar } from '../components/LockedFeature'
import { ItemIcon } from '../components/EquipmentScreen'

const STORE_ITEMS = [
  { id:'hat_beanie',     slot:'hat',       name:'Beanie',           emoji:'🧢', color:'#ef4444', price:0,   currency:'free',   desc:'Classic streetwear' },
  { id:'hat_cap',        slot:'hat',       name:'Snapback',         emoji:'🧢', color:'#3b82f6', price:80,  currency:'points', desc:'Front to back' },
  { id:'hat_cowboy',     slot:'hat',       name:'Cowboy Hat',       emoji:'🤠', color:'#d97706', price:150, currency:'points', desc:'Yeehaw' },
  { id:'hat_tophat',     slot:'hat',       name:'Top Hat',          emoji:'🎩', color:'#1a1a2e', price:250, currency:'points', desc:'Fancy' },
  { id:'hat_crown',      slot:'hat',       name:'Crown',            emoji:'👑', color:'#fbbf24', price:500, currency:'points', desc:'For legends' },
  { id:'hat_bucket',     slot:'hat',       name:'Bucket Hat',       emoji:'🪣', color:'#22c55e', price:120, currency:'points', desc:'Festival essential' },
  { id:'hat_beret',      slot:'hat',       name:'Beret',            emoji:'🎨', color:'#a855f7', price:180, currency:'points', desc:'Very artistic' },
  { id:'hat_halo',       slot:'hat',       name:'Halo',             emoji:'😇', color:'#fef3c7', price:2,   currency:'coins',  desc:'Angelic edition' },
  { id:'shirt_black',    slot:'shirt',     name:'Black Tee',        emoji:'👕', color:'#1a1a1a', price:0,   currency:'free',   desc:'The classic' },
  { id:'shirt_band',     slot:'shirt',     name:'Band Tee',         emoji:'👕', color:'#7c3aed', price:100, currency:'points', desc:'Vintage feel' },
  { id:'shirt_flannel',  slot:'shirt',     name:'Flannel',          emoji:'🟥', color:'#dc2626', price:140, currency:'points', desc:'Indie crowd' },
  { id:'shirt_denim',    slot:'shirt',     name:'Denim Jacket',     emoji:'🫐', color:'#1d4ed8', price:220, currency:'points', desc:'Toronto winter' },
  { id:'shirt_leather',  slot:'shirt',     name:'Leather Jacket',   emoji:'🖤', color:'#18181b', price:350, currency:'points', desc:'Punk approved' },
  { id:'shirt_hoodie',   slot:'shirt',     name:'Hoodie',           emoji:'👕', color:'#64748b', price:160, currency:'points', desc:'Comfy' },
  { id:'shirt_neon',     slot:'shirt',     name:'Neon Windbreaker', emoji:'🌈', color:'#ec4899', price:3,   currency:'coins',  desc:'Glow in dark' },
  { id:'shirt_suit',     slot:'shirt',     name:'Suit Jacket',      emoji:'🤵', color:'#1e293b', price:400, currency:'points', desc:'Jazz approved' },
  { id:'pants_black',    slot:'pants',     name:'Black Jeans',      emoji:'👖', color:'#18181b', price:0,   currency:'free',   desc:'Classic' },
  { id:'pants_ripped',   slot:'pants',     name:'Ripped Jeans',     emoji:'👖', color:'#1e40af', price:120, currency:'points', desc:'Pre-distressed' },
  { id:'pants_cargos',   slot:'pants',     name:'Cargo Pants',      emoji:'🟩', color:'#4d7c0f', price:150, currency:'points', desc:'Pockets for merch' },
  { id:'pants_plaid',    slot:'pants',     name:'Plaid Trousers',   emoji:'🟧', color:'#c2410c', price:200, currency:'points', desc:'Vintage find' },
  { id:'pants_leather',  slot:'pants',     name:'Leather Pants',    emoji:'🖤', color:'#292524', price:300, currency:'points', desc:'Stage presence' },
  { id:'pants_track',    slot:'pants',     name:'Track Pants',      emoji:'👟', color:'#0ea5e9', price:90,  currency:'points', desc:'Festival ready' },
  { id:'shoes_sneaker',  slot:'shoes',     name:'White Sneakers',   emoji:'👟', color:'#f8fafc', price:0,   currency:'free',   desc:'Fresh out box' },
  { id:'shoes_boots',    slot:'shoes',     name:'Doc Martens',      emoji:'🥾', color:'#292524', price:180, currency:'points', desc:'Mosh pit ready' },
  { id:'shoes_hightop',  slot:'shoes',     name:'High Tops',        emoji:'👟', color:'#ef4444', price:140, currency:'points', desc:'Classic Chucks' },
  { id:'shoes_chelsea',  slot:'shoes',     name:'Chelsea Boots',    emoji:'🥾', color:'#78350f', price:220, currency:'points', desc:'Jazz nights' },
  { id:'shoes_platform', slot:'shoes',     name:'Platforms',        emoji:'👠', color:'#7c3aed', price:3,   currency:'coins',  desc:'+4 inches' },
  { id:'shoes_slides',   slot:'shoes',     name:'Slides',           emoji:'🩴', color:'#fbbf24', price:60,  currency:'points', desc:'Comfort first' },
  { id:'acc_guitar',     slot:'accessory', name:'Guitar',           emoji:'🎸', color:'#d97706', price:200, currency:'points', desc:'Air guitar unlocked' },
  { id:'acc_chain',      slot:'accessory', name:'Gold Chain',       emoji:'📿', color:'#fbbf24', price:150, currency:'points', desc:'Drip activated' },
  { id:'acc_shades',     slot:'accessory', name:'Sunglasses',       emoji:'🕶️', color:'#1a1a1a', price:100, currency:'points', desc:'Indoors fine too' },
  { id:'acc_headphones', slot:'accessory', name:'Headphones',       emoji:'🎧', color:'#22d3ee', price:180, currency:'points', desc:'Always in zone' },
  { id:'acc_camera',     slot:'accessory', name:'Camera',           emoji:'📸', color:'#64748b', price:250, currency:'points', desc:'Document everything' },
  { id:'acc_vinyl',      slot:'accessory', name:'Vinyl Record',     emoji:'💿', color:'#a855f7', price:120, currency:'points', desc:'Crate digger' },
  { id:'acc_baton',      slot:'accessory', name:'Glow Stick',       emoji:'🟢', color:'#22c55e', price:50,  currency:'points', desc:'Rave essential' },
  { id:'acc_cape',       slot:'accessory', name:'Cape',             emoji:'🦸', color:'#ec4899', price:4,   currency:'coins',  desc:'Legendary look' },
]

const SLOTS      = ['hat','shirt','pants','shoes','accessory']
const SLOT_LABELS = { hat:'🎩 Hats', shirt:'👕 Shirts', pants:'👖 Pants', shoes:'👟 Shoes', accessory:'🎸 Accessories' }

export default function StorePage() {
  const { profile, updateProfile } = useAuth()
  const [activeSlot, setActiveSlot]   = useState('shirt')
  const [toast, setToast]             = useState(null)
  const [buying, setBuying]           = useState(null)
  const [upgradeTier, setUpgradeTier]  = useState(null)
  const [previewItem, setPreviewItem] = useState(null)
  const [addingMoney, setAddingMoney] = useState(false)

  // Always read live from profile
  const equipped = profile?.equipped_items || {}
  const owned    = profile?.owned_items    || []
  const points   = profile?.points         ?? 0
  const coins    = profile?.coins          ?? 0

  const slotItems = STORE_ITEMS.filter(i => i.slot === activeSlot)

  // Build preview equipped — overlay hovered item
  const previewEquipped = previewItem
    ? { ...equipped, [previewItem.slot]: { id:previewItem.id, name:previewItem.name, color:previewItem.color } }
    : equipped

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 2500)
  }

  const giveUnlimitedMoney = async () => {
    setAddingMoney(true)
    await updateProfile({ points: 999999, coins: 999 })
    setAddingMoney(false)
    showToast('💰 999,999 pts + 999 coins added!')
  }

  const handleClick = async (item) => {
    const isOwned_    = owned.includes(item.id)
    const isEquipped_ = equipped[item.slot]?.id === item.id

    // Already equipped → unequip
    if (isEquipped_) {
      const updated = { ...equipped }
      delete updated[item.slot]
      await updateProfile({ equipped_items: updated })
      setPreviewItem(null)
      showToast(`${item.name} unequipped`, 'info')
      return
    }

    // Owned — can only equip from Inventory, not the store
    if (isOwned_) {
      showToast('Go to ✏️ Edit Character → Change Clothes to equip!', 'info')
      return
    }

    // Free → claim + equip
    if (item.currency === 'free') {
      await updateProfile({ owned_items:[...owned,item.id], equipped_items:{...equipped,[item.slot]:{id:item.id,name:item.name,color:item.color,emoji:item.emoji}} })
      setPreviewItem(null)
      showToast(`🎁 ${item.name} claimed & equipped!`)
      return
    }

    // Check funds
    if (item.currency === 'points' && points < item.price) { showToast(`Need ${item.price} pts — tap 💰 to get rich!`, 'error'); return }
    if (item.currency === 'coins'  && coins  < item.price) { showToast(`Need ${item.price} coins!`, 'error'); return }

    // Buy → equip
    setBuying(item.id)
    try {
      const newPoints = item.currency === 'points' ? Math.max(0, points - item.price) : points
      const newCoins  = item.currency === 'coins'  ? Math.max(0, coins  - item.price) : coins
      await updateProfile({ points:newPoints, coins:newCoins, owned_items:[...owned,item.id], equipped_items:{...equipped,[item.slot]:{id:item.id,name:item.name,color:item.color,emoji:item.emoji}} })
      setPreviewItem(null)
      showToast(`🎉 ${item.name} bought & equipped!`)
    } catch(e) { showToast('Something went wrong', 'error') }
    setBuying(null)
  }

  // Button label + style
  const getBtn = (item) => {
    const isOwned_    = owned.includes(item.id)
    const isEquipped_ = equipped[item.slot]?.id === item.id
    if (buying === item.id) return { label:'...', bg:'rgba(255,255,255,0.1)', color:'white', border:'rgba(255,255,255,0.1)' }
    if (isEquipped_) return { label:'✓ Equipped', bg:'rgba(100,116,139,0.15)', color:'rgba(255,255,255,0.3)', border:'rgba(255,255,255,0.1)' }
    if (isOwned_)    return { label:'OWNED', bg:'rgba(100,116,139,0.12)', color:'rgba(255,255,255,0.25)', border:'rgba(255,255,255,0.08)' }
    if (item.currency === 'free') return { label:'🎁 Get Free', bg:'rgba(34,197,94,0.15)', color:'#86efac', border:'rgba(34,197,94,0.4)' }
    if (item.currency === 'coins') return { label:`💎 ${item.price}`, bg:'rgba(168,85,247,0.15)', color:'#d8b4fe', border:'rgba(168,85,247,0.4)' }
    return { label:`⭐ ${item.price}`, bg:'rgba(251,191,36,0.15)', color:'#fbbf24', border:'rgba(251,191,36,0.4)' }
  }

  return (
    <div className="page-enter" style={{ paddingBottom:'6rem', maxWidth:700, margin:'0 auto', overflow:'hidden' }}>

      {toast && (
        <div className="toast" style={{ background: toast.type==='error'?'linear-gradient(135deg,#ef4444,#dc2626)':toast.type==='info'?'linear-gradient(135deg,#3b82f6,#1d4ed8)':'linear-gradient(135deg,#22d3ee,#3b82f6)', color:'white' }}>{toast.msg}</div>
      )}

      {/* All content below avatar gets padding */}
      <div style={{ padding:'0 1rem' }}>

      {/* Header */}
      <div style={{ textAlign:'center', marginBottom:16 }}>
        <h1 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.8rem', margin:'0 0 4px' }}>🛍️ The Drop</h1>
        <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'13px', margin:0 }}>Hover to preview · Click to equip</p>
      </div>

      {/* Currency + Get Rich */}
      <div style={{ display:'flex', gap:10, marginBottom:14, alignItems:'stretch' }}>
        <div style={{ flex:1, background:'rgba(251,191,36,0.1)', border:'1px solid rgba(251,191,36,0.25)', borderRadius:'1rem', padding:'10px 14px', display:'flex', alignItems:'center', gap:8 }}>
          <span style={{ fontSize:'1.1rem' }}>⭐</span>
          <div>
            <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'9px', fontWeight:700, letterSpacing:'0.1em', margin:0 }}>POINTS</p>
            <p style={{ color:'#fbbf24', fontWeight:900, fontSize:'1.1rem', margin:0, fontFamily:'Poppins,sans-serif' }}>{(points||0).toLocaleString()}</p>
          </div>
        </div>
        <div style={{ flex:1, background:'rgba(168,85,247,0.1)', border:'1px solid rgba(168,85,247,0.25)', borderRadius:'1rem', padding:'10px 14px', display:'flex', alignItems:'center', gap:8 }}>
          <span style={{ fontSize:'1.1rem' }}>💎</span>
          <div>
            <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'9px', fontWeight:700, letterSpacing:'0.1em', margin:0 }}>COINS</p>
            <p style={{ color:'#d8b4fe', fontWeight:900, fontSize:'1.1rem', margin:0, fontFamily:'Poppins,sans-serif' }}>{(coins||0).toLocaleString()}</p>
          </div>
        </div>
        <button onClick={giveUnlimitedMoney} disabled={addingMoney} style={{ padding:'10px 14px', background:'linear-gradient(135deg,#fbbf24,#f59e0b)', border:'none', borderRadius:'1rem', color:'white', fontWeight:800, fontSize:'12px', cursor:'pointer', opacity: addingMoney ? 0.6 : 1, whiteSpace:'nowrap' }}>
          {addingMoney ? '...' : '💰 Get Rich'}
        </button>
      </div>

      {/* City Avatar preview */}
      <div style={{ marginBottom:14 }}>
        <CityAvatar
          character={profile?.character||{}}
          equippedItems={previewEquipped}
          username={previewItem ? `👀 ${previewItem.name}` : (profile?.username||'')}
          size={130}
          showName={true}
          fps={8}
        />
      </div>

      {/* Slot tabs */}
      <div style={{ display:'flex', gap:6, marginBottom:12, overflowX:'auto', paddingBottom:2 }} className="no-scrollbar">
            {SLOTS.map(slot => (
              <button key={slot} onClick={() => { setActiveSlot(slot); setPreviewItem(null) }} style={{ borderRadius:999, padding:'5px 12px', fontSize:'11px', fontWeight:700, border:'1px solid', cursor:'pointer', whiteSpace:'nowrap', flexShrink:0, background: activeSlot===slot?'linear-gradient(135deg,#22d3ee,#3b82f6)':'rgba(10,10,30,0.8)', color: activeSlot===slot?'white':'rgba(255,255,255,0.5)', borderColor: activeSlot===slot?'#22d3ee':'rgba(255,255,255,0.1)', transition:'all 0.2s', position:'relative' }}>
                {SLOT_LABELS[slot]}
                {equipped[slot] && <div style={{ position:'absolute', top:3, right:3, width:5, height:5, borderRadius:'50%', background:'#22d3ee' }} />}
              </button>
            ))}
      </div>

      {/* Items grid */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(120px,1fr))', gap:10 }}>
            {slotItems.map(item => {
              const isOwned_    = owned.includes(item.id)
              const isEquipped_ = equipped[item.slot]?.id === item.id
              const isPreviewing = previewItem?.id === item.id
              const btn = getBtn(item)

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setPreviewItem(item)}
                  onMouseLeave={() => !buying && setPreviewItem(null)}
                  onTouchStart={() => setPreviewItem(p => p?.id === item.id ? null : item)}
                  onClick={() => handleClick(item)}
                  style={{
                    background: isEquipped_ ? `linear-gradient(145deg,${item.color}20,rgba(10,10,30,0.95))` : isPreviewing ? `${item.color}12` : 'rgba(10,10,30,0.9)',
                    border:`${isEquipped_?'2px':'1px'} solid ${isEquipped_ ? item.color+'80' : isPreviewing ? item.color+'50' : 'rgba(255,255,255,0.07)'}`,
                    borderRadius:'1rem', padding:'0.85rem 0.6rem', textAlign:'center',
                    cursor:'pointer', transition:'all 0.15s', position:'relative', overflow:'hidden',
                    boxShadow: isEquipped_ ? `0 0 16px ${item.color}30` : 'none',
                    // Owned but not equipped = slightly dimmed
                    opacity: (isOwned_ && !isEquipped_ && !isPreviewing) ? 0.75 : 1,
                  }}
                >
                  {/* Status badges */}
                  {isEquipped_ && <div style={{ position:'absolute', top:5, right:5, background:'#22d3ee', borderRadius:999, padding:'1px 5px', fontSize:'8px', fontWeight:800, color:'white', lineHeight:1.4 }}>ON</div>}
                  {isOwned_ && !isEquipped_ && <div style={{ position:'absolute', top:5, right:5, background:'rgba(100,116,139,0.3)', border:'1px solid rgba(100,116,139,0.4)', borderRadius:999, padding:'1px 5px', fontSize:'8px', fontWeight:700, color:'#94a3b8', lineHeight:1.4 }}>OWNED</div>}
                  {item.currency === 'free' && !isOwned_ && <div style={{ position:'absolute', top:5, left:5, background:'rgba(34,197,94,0.2)', borderRadius:999, padding:'1px 5px', fontSize:'8px', fontWeight:800, color:'#86efac', lineHeight:1.4 }}>FREE</div>}

                  {/* Icon */}
                  <div style={{ margin:'0 auto 7px', transition:'transform 0.15s', transform: isPreviewing?'scale(1.1)':'scale(1)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <ItemIcon id={item.id} color={item.color} size={44} />
                  </div>

                  <h3 style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'0.75rem', margin:'0 0 3px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item.name}</h3>
                  <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'9px', margin:'0 0 7px', lineHeight:1.3, minHeight:20 }}>{item.desc}</p>

                  <div style={{ padding:'4px 6px', borderRadius:999, fontSize:'9px', fontWeight:700, background:btn.bg, color:btn.color, border:`1px solid ${btn.border}` }}>
                    {btn.label}
                  </div>
                </div>
              )
            })}
          </div>

      <div style={{ background:'linear-gradient(135deg,rgba(168,85,247,0.08),rgba(236,72,153,0.08))', border:'1px solid rgba(168,85,247,0.18)', borderRadius:'1.25rem', padding:'1rem', textAlign:'center' }}>
        <div style={{ fontSize:'1.5rem', marginBottom:4 }}>🎭</div>
        <h3 style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', margin:'0 0 3px', fontSize:'0.95rem' }}>Emotes & App Skins Coming Soon</h3>
        <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'11px', margin:0 }}>Air guitar, headbang, mic drop — and full UI themes</p>
      </div>
      {/* Locked features */}
      <LockedFeaturesBar onUnlock={(tier) => setUpgradeTier(tier)} />
      {upgradeTier && <UpgradeModal tier={upgradeTier} onClose={() => setUpgradeTier(null)} />}
      </div>
    </div>
  )
}
