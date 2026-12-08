import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Map, Compass, Calendar, User, Users, MoreHorizontal } from 'lucide-react'
import RightDrawer from './RightDrawer'

const NAV = [
  { label:'Discover', icon:Compass,       path:'/discover' },
  { label:'Events',   icon:Calendar,      path:'/my-events' },
  { label:'Map',      icon:Map,           path:'/map', center:true },
  { label:'Friends',  icon:Users,         path:'/friends' },
  { label:'Profile',  icon:User,          path:'/profile' },
]

export default function Layout({ children }) {
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div style={{ minHeight:'100vh', background:'#0a0a1e' }}>
      <RightDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <main style={{ paddingBottom:88 }}>{children}</main>

      <nav style={{ position:'fixed', bottom:0, left:0, right:0, zIndex:100, pointerEvents:'none' }}>
        <div style={{ position:'absolute', inset:0, background:'linear-gradient(180deg,transparent 0%,rgba(8,8,24,0.85) 30%,rgba(8,8,24,0.98) 100%)', backdropFilter:'blur(16px)', WebkitBackdropFilter:'blur(16px)' }}/>
        <div style={{ position:'absolute', top:0, left:'10%', right:'10%', height:1, background:'linear-gradient(90deg,transparent,rgba(34,211,238,0.3),transparent)' }}/>

        <div style={{ position:'relative', display:'flex', alignItems:'flex-end', justifyContent:'space-around', padding:'0 2px 16px', maxWidth:560, margin:'0 auto' }}>
          {NAV.map(({ label, icon:Icon, path, center }) => {
            const active = pathname === path || (path === '/map' && pathname === '/')

            if (center) return (
              <Link key={path} to={path} style={{ pointerEvents:'all', display:'flex', flexDirection:'column', alignItems:'center', marginBottom:12, textDecoration:'none' }}>
                <div style={{
                  width:58, height:58, borderRadius:'50%',
                  background: active ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'linear-gradient(135deg,#1e3a8a,#1e40af)',
                  border:`3px solid ${active ? 'rgba(34,211,238,0.6)' : 'rgba(255,255,255,0.15)'}`,
                  boxShadow: active ? '0 0 0 6px rgba(34,211,238,0.15),0 8px 32px rgba(34,211,238,0.5)' : '0 0 0 4px rgba(255,255,255,0.05),0 8px 24px rgba(0,0,0,0.5)',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  transition:'all 0.3s cubic-bezier(0.22,1,0.36,1)',
                  transform: active ? 'scale(1.08)' : 'scale(1)',
                }}>
                  <Icon size={24} color="white"/>
                </div>
                <span style={{ fontSize:'9px', fontWeight:700, color:active?'#22d3ee':'rgba(255,255,255,0.4)', marginTop:4, letterSpacing:'0.06em', textTransform:'uppercase' }}>{label}</span>
              </Link>
            )

            return (
              <Link key={path} to={path} style={{ pointerEvents:'all', display:'flex', flexDirection:'column', alignItems:'center', gap:3, padding:'8px 8px', borderRadius:'1rem', textDecoration:'none', transition:'all 0.2s', marginBottom:4, position:'relative' }}>
                {active && <div style={{ position:'absolute', top:-2, width:4, height:4, borderRadius:'50%', background:'#22d3ee', boxShadow:'0 0 6px rgba(34,211,238,0.8)' }}/>}
                <div style={{
                  width:40, height:40, borderRadius:'12px',
                  background: active ? 'rgba(34,211,238,0.15)' : 'transparent',
                  border:`1px solid ${active ? 'rgba(34,211,238,0.4)' : 'transparent'}`,
                  display:'flex', alignItems:'center', justifyContent:'center',
                  transition:'all 0.2s',
                  transform: active ? 'translateY(-2px)' : 'none',
                }}>
                  <Icon size={18} color={active?'#22d3ee':'rgba(255,255,255,0.4)'}/>
                </div>
                <span style={{ fontSize:'9px', fontWeight:700, color:active?'#22d3ee':'rgba(255,255,255,0.35)', letterSpacing:'0.05em', textTransform:'uppercase' }}>{label}</span>
              </Link>
            )
          })}

          {/* More button — opens drawer */}
          <button
            onClick={() => setDrawerOpen(true)}
            style={{
              pointerEvents:'all',
              display:'flex', flexDirection:'column', alignItems:'center',
              gap:3, padding:'8px 8px', borderRadius:'1rem',
              background:'none', border:'none', cursor:'pointer',
              transition:'all 0.2s', marginBottom:4,
            }}
          >
            <div style={{
              width:40, height:40, borderRadius:'12px',
              background: drawerOpen ? 'rgba(168,85,247,0.15)' : 'transparent',
              border:`1px solid ${drawerOpen ? 'rgba(168,85,247,0.4)' : 'transparent'}`,
              display:'flex', alignItems:'center', justifyContent:'center',
              transition:'all 0.2s',
            }}>
              <MoreHorizontal size={18} color={drawerOpen?'#d8b4fe':'rgba(255,255,255,0.4)'}/>
            </div>
            <span style={{ fontSize:'9px', fontWeight:700, color:drawerOpen?'#d8b4fe':'rgba(255,255,255,0.35)', letterSpacing:'0.05em', textTransform:'uppercase' }}>More</span>
          </button>
        </div>
      </nav>
    </div>
  )
}
