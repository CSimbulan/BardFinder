import React, { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { X } from 'lucide-react'

const ACTIONS = [
  { icon:'👥', label:'Friends',     path:'/friends',    color:'#22d3ee', desc:'See who\'s going out' },
  { icon:'🛍️', label:'Store',       path:'/store',      color:'#a855f7', desc:'Spend your points' },
  { icon:'📅', label:'My Events',   path:'/my-events',  color:'#f59e0b', desc:'Shows you\'re attending' },
  { icon:'📍', label:'Add Venue',   path:'/add-venue',  color:'#22c55e', desc:'Submit a Toronto venue' },
  { icon:'🏆', label:'Trophies',    path:'/achievements',color:'#fbbf24', desc:'Your badges and milestones' },
  { icon:'📅', label:'Calendar',    path:'/calendar',   color:'#ec4899', desc:'Browse by date' },
  { icon:'⚙️', label:'Settings',    path:'/settings',   color:'#64748b', desc:'Preferences and account' },
]

export default function RightDrawer({ open, onClose }) {
  const { profile } = useAuth()
  const navigate = useNavigate()

  // Close on Escape
  useEffect(() => {
    const handler = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // Prevent body scroll when open
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position:'fixed', inset:0, zIndex:200,
          background:'rgba(5,5,20,0.7)',
          backdropFilter:'blur(4px)',
          opacity: open ? 1 : 0,
          pointerEvents: open ? 'all' : 'none',
          transition:'opacity 0.25s',
        }}
      />

      {/* Drawer */}
      <div style={{
        position:'fixed', top:0, right:0, bottom:0,
        width: 280, zIndex:201,
        background:'rgba(8,8,24,0.98)',
        borderLeft:'1px solid rgba(255,255,255,0.08)',
        boxShadow:'-8px 0 40px rgba(0,0,0,0.6)',
        transform: open ? 'translateX(0)' : 'translateX(100%)',
        transition:'transform 0.3s cubic-bezier(0.22,1,0.36,1)',
        display:'flex', flexDirection:'column',
        overflowY:'auto',
      }}>
        {/* Top glow */}
        <div style={{ position:'absolute', top:0, left:0, right:0, height:2, background:'linear-gradient(90deg,transparent,#22d3ee,transparent)' }}/>

        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 16px 12px', borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
          <div>
            <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'15px', margin:0 }}>
              {profile?.username || 'Explorer'}
            </p>
            <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'11px', margin:0 }}>
              Level {Math.floor((profile?.total_events_attended||0)/5)+1} · {profile?.points||0} pts
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ width:32, height:32, borderRadius:'50%', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}
          >
            <X size={14} color="rgba(255,255,255,0.5)" />
          </button>
        </div>

        {/* Quick actions */}
        <div style={{ padding:'12px 12px 8px' }}>
          <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:'0 0 10px', paddingLeft:4 }}>QUICK ACCESS</p>
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            {ACTIONS.map(a => (
              <Link
                key={a.path}
                to={a.path}
                onClick={onClose}
                style={{ textDecoration:'none' }}
              >
                <div style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 12px', background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:'1rem', transition:'all 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = `${a.color}12`}
                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                >
                  <div style={{ width:38, height:38, borderRadius:'10px', background:`${a.color}18`, border:`1px solid ${a.color}30`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.1rem', flexShrink:0 }}>
                    {a.icon}
                  </div>
                  <div>
                    <p style={{ color:'white', fontWeight:700, fontSize:'13px', margin:'0 0 1px', fontFamily:'Poppins,sans-serif' }}>{a.label}</p>
                    <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'11px', margin:0 }}>{a.desc}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Edit character CTA */}
        <div style={{ padding:'8px 12px 16px' }}>
          <button
            onClick={() => { navigate('/edit-character'); onClose() }}
            style={{ width:'100%', padding:'13px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:'1rem', color:'white', fontWeight:800, fontSize:'13px', cursor:'pointer', fontFamily:'Poppins,sans-serif', boxShadow:'0 4px 16px rgba(34,211,238,0.3)', display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}
          >
            ✏️ Edit Character
          </button>
        </div>

        {/* Support the team button */}
        <div style={{ padding:'0 12px 12px' }}>
          <div style={{ background:'linear-gradient(135deg,rgba(34,211,238,0.1),rgba(168,85,247,0.1))', border:'1px solid rgba(34,211,238,0.2)', borderRadius:'1.25rem', padding:'14px', textAlign:'center' }}>
            <p style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'14px', margin:'0 0 4px' }}>❤️ Support BardFinder</p>
            <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:'0 0 12px', lineHeight:1.5 }}>Help us keep the map free for everyone in Toronto's music scene</p>
            <button
              onClick={() => { navigate('/profile'); onClose() }}
              style={{ width:'100%', padding:'11px', background:'linear-gradient(135deg,#22d3ee,#a855f7)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'13px', cursor:'pointer', fontFamily:'Poppins,sans-serif' }}
            >
              💜 Support the Team
            </button>
          </div>
        </div>

        {/* Bottom links */}
        <div style={{ marginTop:'auto', padding:'12px 16px 32px', borderTop:'1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display:'flex', gap:12, justifyContent:'center' }}>
            {[['Terms','/terms'],['Privacy','/privacy'],['Guidelines','/guidelines']].map(([label,path]) => (
              <Link key={path} to={path} onClick={onClose} style={{ color:'rgba(255,255,255,0.25)', fontSize:'11px', textDecoration:'none', fontWeight:600 }}>{label}</Link>
            ))}
          </div>
          <p style={{ color:'rgba(255,255,255,0.15)', fontSize:'10px', textAlign:'center', margin:'8px 0 0' }}>BardFinder by MenguPixel · Toronto</p>
        </div>
      </div>
    </>
  )
}
