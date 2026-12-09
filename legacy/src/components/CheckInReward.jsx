import { useFloatingXP } from './FloatingXP'
import { soundCheckIn, soundLevelUp, soundXP } from '../lib/sounds'
import React, { useEffect, useRef, useState } from 'react'

// Confetti particle
function useConfetti(canvasRef, active) {
  useEffect(() => {
    if (!active || !canvasRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    canvas.width  = window.innerWidth
    canvas.height = window.innerHeight

    const COLORS = ['#22d3ee','#a855f7','#ec4899','#fbbf24','#22c55e','#f97316','#3b82f6']
    const particles = Array.from({ length: 120 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 80,
      vx: (Math.random() - 0.5) * 4,
      vy: 2 + Math.random() * 4,
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 8,
      w: 6 + Math.random() * 8,
      h: 3 + Math.random() * 5,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      opacity: 1,
    }))

    let raf
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      let alive = false
      particles.forEach(p => {
        if (p.y > canvas.height + 20) return
        alive = true
        p.x   += p.vx
        p.y   += p.vy
        p.vy  += 0.08
        p.rot += p.vrot
        p.opacity = Math.max(0, 1 - p.y / canvas.height)
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot * Math.PI / 180)
        ctx.globalAlpha = p.opacity
        ctx.fillStyle = p.color
        ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h)
        ctx.restore()
      })
      if (alive) raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [active])
}

// Animated counter
function Counter({ from, to, duration = 1200 }) {
  const [val, setVal] = useState(from)
  useEffect(() => {
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1)
      const ease = 1 - Math.pow(1 - t, 3)
      setVal(Math.round(from + (to - from) * ease))
      if (t < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, [to])
  return <>{val.toLocaleString()}</>
}

// XP bar animation
function XPBar({ from, to, level, newLevel }) {
  const [width, setWidth] = useState(from)
  const leveledUp = newLevel > level

  useEffect(() => {
    setTimeout(() => {
      const start = performance.now()
      const tick = (now) => {
        const t = Math.min((now - start) / 1000, 1)
        const ease = 1 - Math.pow(1 - t, 2)
        setWidth(from + (to - from) * ease)
        if (t < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, 600)
  }, [])

  return (
    <div style={{ width:'100%' }}>
      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
        <span style={{ color:'rgba(255,255,255,0.5)', fontSize:'11px', fontWeight:700 }}>
          {leveledUp ? `LEVEL ${level} → ${newLevel}` : `LEVEL ${level}`}
        </span>
        <span style={{ color:'#22d3ee', fontSize:'11px', fontWeight:700 }}>
          {5 - Math.round(to/20)} shows to Lvl {newLevel + (leveledUp ? 1 : 0)}
        </span>
      </div>
      <div style={{ height:10, background:'rgba(255,255,255,0.08)', borderRadius:999, overflow:'hidden', position:'relative' }}>
        <div style={{
          height:'100%', borderRadius:999,
          width: `${Math.min(width, 100)}%`,
          background: leveledUp
            ? 'linear-gradient(90deg,#fbbf24,#f59e0b)'
            : 'linear-gradient(90deg,#22d3ee,#3b82f6)',
          boxShadow: leveledUp
            ? '0 0 12px rgba(251,191,36,0.6)'
            : '0 0 12px rgba(34,211,238,0.5)',
          transition: 'width 0.05s linear',
        }}/>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────
export default function CheckInReward({
  venueName,
  pointsEarned = 25,
  prevPoints   = 0,
  prevEvents   = 0,
  onDismiss,
}) {
  const canvasRef   = useRef(null)
  const [show, setShow] = useState(false)
  const [showXP, setShowXP] = useState(false)
  const [pulse, setPulse] = useState(false)

  const newEvents  = prevEvents + 1
  const prevLevel  = Math.floor(prevEvents / 5) + 1
  const newLevel   = Math.floor(newEvents  / 5) + 1
  const leveledUp  = newLevel > prevLevel

  const prevXP  = (prevEvents % 5) / 5 * 100
  const newXP   = (newEvents  % 5) / 5 * 100

  useEffect(() => {
    setTimeout(() => setShow(true),   50)
    setTimeout(() => setPulse(true),  300)
    setTimeout(() => {
      setShowXP(true)
      if (leveledUp) {
        soundLevelUp()
      } else {
        soundCheckIn()
      }
    }, 400)
    // Spawn floating XP numbers
    setTimeout(() => {
      for(let i=0;i<3;i++) setTimeout(()=>{
        if(window._spawnXP) window._spawnXP('+' + Math.round(pointsEarned/3) + ' XP', '#fbbf24')
      }, i*200)
    }, 600)
    // XP tick sounds
    setTimeout(() => soundXP(), 800)
  }, [])

  useConfetti(canvasRef, show)

  const handleDismiss = () => {
    setShow(false)
    setTimeout(onDismiss, 300)
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '1rem',
      background: 'rgba(5,5,20,0.92)',
      backdropFilter: 'blur(12px)',
      opacity: show ? 1 : 0,
      transition: 'opacity 0.3s',
    }}>
      {/* Confetti canvas */}
      <canvas ref={canvasRef} style={{ position:'absolute', inset:0, pointerEvents:'none', zIndex:1 }}/>

      {/* Reward card */}
      <div style={{
        position: 'relative', zIndex: 2,
        background: 'rgba(10,10,30,0.98)',
        border: '1px solid rgba(34,211,238,0.3)',
        borderRadius: '2rem',
        padding: '2.5rem 2rem',
        maxWidth: 360, width: '100%',
        textAlign: 'center',
        boxShadow: '0 0 0 1px rgba(34,211,238,0.1), 0 24px 80px rgba(0,0,0,0.8), 0 0 80px rgba(34,211,238,0.08)',
        transform: show ? 'scale(1) translateY(0)' : 'scale(0.9) translateY(20px)',
        transition: 'transform 0.4s cubic-bezier(0.22,1,0.36,1)',
      }}>

        {/* Top glow line */}
        <div style={{ position:'absolute', top:0, left:'10%', right:'10%', height:2, background:'linear-gradient(90deg,transparent,#22d3ee,transparent)', borderRadius:999 }}/>

        {/* Check mark burst */}
        <div style={{
          width: 90, height: 90, borderRadius: '50%',
          background: 'linear-gradient(135deg,#22d3ee,#3b82f6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 20px',
          fontSize: '2.8rem',
          boxShadow: pulse
            ? '0 0 0 20px rgba(34,211,238,0.08), 0 0 60px rgba(34,211,238,0.3)'
            : '0 0 0 0 rgba(34,211,238,0)',
          transition: 'box-shadow 0.6s cubic-bezier(0.22,1,0.36,1)',
          animation: show ? 'spin-in 0.5s cubic-bezier(0.22,1,0.36,1)' : 'none',
        }}>
          ✓
        </div>

        {/* Checked in */}
        <p style={{ color:'rgba(255,255,255,0.45)', fontSize:'11px', fontWeight:700, letterSpacing:'0.2em', margin:'0 0 6px' }}>
          CHECKED IN AT
        </p>
        <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.4rem', margin:'0 0 24px', lineHeight:1.2 }}>
          {venueName}
        </h2>

        {/* Points earned */}
        <div style={{ background:'linear-gradient(135deg,rgba(251,191,36,0.15),rgba(245,158,11,0.08))', border:'1px solid rgba(251,191,36,0.3)', borderRadius:'1.25rem', padding:'16px', marginBottom:20 }}>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', margin:'0 0 6px' }}>POINTS EARNED</p>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:10 }}>
            <span style={{ fontSize:'3rem', fontFamily:'Poppins,sans-serif', fontWeight:900, background:'linear-gradient(135deg,#fbbf24,#f59e0b)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', lineHeight:1 }}>
              +{pointsEarned}
            </span>
            <div style={{ textAlign:'left' }}>
              <p style={{ color:'#fbbf24', fontWeight:700, margin:0, fontSize:'13px' }}>pts</p>
              <p style={{ color:'rgba(255,255,255,0.35)', margin:0, fontSize:'11px' }}>
                Total: <Counter from={prevPoints} to={prevPoints + pointsEarned} />
              </p>
            </div>
          </div>
        </div>

        {/* Level up banner */}
        {leveledUp && (
          <div style={{ background:'linear-gradient(135deg,rgba(251,191,36,0.2),rgba(245,158,11,0.15))', border:'1px solid rgba(251,191,36,0.5)', borderRadius:'1rem', padding:'12px', marginBottom:16, animation:'pop-in 0.4s cubic-bezier(0.22,1,0.36,1) 0.8s both' }}>
            <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'#fbbf24', fontSize:'1.1rem', margin:0 }}>
              🎉 LEVEL UP! → {newLevel}
            </p>
          </div>
        )}

        {/* XP bar */}
        {showXP && (
          <div style={{ marginBottom:24, animation:'fade-up 0.4s ease' }}>
            <XPBar from={prevXP} to={newXP} level={prevLevel} newLevel={newLevel} />
            <p style={{ color:'rgba(255,255,255,0.25)', fontSize:'11px', marginTop:6 }}>
              Show #{newEvents} attended 🎵
            </p>
          </div>
        )}

        {/* Dismiss */}
        <button
          onClick={handleDismiss}
          style={{
            width:'100%', padding:'14px',
            background:'linear-gradient(135deg,#22d3ee,#3b82f6)',
            border:'none', borderRadius:999, color:'white',
            fontWeight:800, fontSize:'15px', cursor:'pointer',
            fontFamily:'Poppins,sans-serif',
            boxShadow:'0 8px 24px rgba(34,211,238,0.35)',
            transition:'transform 0.15s',
          }}
          onMouseDown={e => e.currentTarget.style.transform='scale(0.97)'}
          onMouseUp={e => e.currentTarget.style.transform='scale(1)'}
        >
          Let's go! 🎸
        </button>
      </div>

      <style>{`
        @keyframes spin-in {
          from { transform: scale(0) rotate(-180deg); opacity:0; }
          to   { transform: scale(1) rotate(0deg);    opacity:1; }
        }
        @keyframes pop-in {
          from { transform: scale(0.8); opacity:0; }
          to   { transform: scale(1);   opacity:1; }
        }
        @keyframes fade-up {
          from { transform: translateY(10px); opacity:0; }
          to   { transform: translateY(0);    opacity:1; }
        }
      `}</style>
    </div>
  )
}
