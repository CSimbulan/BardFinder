import React, { useState, useCallback } from 'react'

// ── Floating XP number that flies upward and fades ───────
function FloatingNumber({ id, text, x, y, color, onDone }) {
  return (
    <div
      onAnimationEnd={onDone}
      style={{
        position:'fixed',
        left: x, top: y,
        color: color || '#fbbf24',
        fontFamily:'Poppins,sans-serif',
        fontWeight:900,
        fontSize:'18px',
        pointerEvents:'none',
        zIndex:9999,
        textShadow:`0 0 10px ${color || '#fbbf24'}`,
        animation:'float-xp 1.2s cubic-bezier(0.22,1,0.36,1) forwards',
        whiteSpace:'nowrap',
      }}
    >
      {text}
    </div>
  )
}

// ── Hook to use floating XP anywhere ──────────────────────
let globalSpawn = null

export function useFloatingXP() {
  const spawn = useCallback((text, color) => {
    if (globalSpawn) globalSpawn(text, color)
  }, [])
  return spawn
}

// ── Provider — put this once near root ────────────────────
export default function FloatingXPProvider() {
  const [numbers, setNumbers] = useState([])

  // Register global spawn function
  globalSpawn = window._spawnXP = (text, color = '#fbbf24') => {
    const id = Date.now() + Math.random()
    // Random position near centre of screen
    const x = window.innerWidth * 0.5 + (Math.random() - 0.5) * 80
    const y = window.innerHeight * 0.5 + (Math.random() - 0.5) * 40
    setNumbers(prev => [...prev, { id, text, x, y, color }])
  }

  const remove = (id) => setNumbers(prev => prev.filter(n => n.id !== id))

  return (
    <>
      {numbers.map(n => (
        <FloatingNumber key={n.id} {...n} onDone={() => remove(n.id)} />
      ))}
      <style>{`
        @keyframes float-xp {
          0%   { transform:translateY(0) scale(1);   opacity:1; }
          60%  { transform:translateY(-60px) scale(1.2); opacity:1; }
          100% { transform:translateY(-100px) scale(0.8); opacity:0; }
        }
      `}</style>
    </>
  )
}
