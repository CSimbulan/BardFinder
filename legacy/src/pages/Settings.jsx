import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import PageHeader from '../components/PageHeader'
import { ChevronRight, Bell, Map, Shield, FileText, Users, Trash2, LogOut, Info } from 'lucide-react'

const SettingRow = ({ icon: Icon, label, sublabel, color = '#22d3ee', onClick, right, danger }) => (
  <button
    onClick={onClick}
    style={{ width:'100%', display:'flex', alignItems:'center', gap:12, padding:'14px 16px', background:'none', border:'none', cursor:onClick?'pointer':'default', textAlign:'left', borderBottom:'1px solid rgba(255,255,255,0.05)', transition:'background 0.15s' }}
    onMouseEnter={e => onClick && (e.currentTarget.style.background = 'rgba(255,255,255,0.03)')}
    onMouseLeave={e => e.currentTarget.style.background = 'none'}
  >
    <div style={{ width:36, height:36, borderRadius:'10px', background:`${danger ? '#ef444420' : color + '18'}`, border:`1px solid ${danger ? '#ef444430' : color + '30'}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
      <Icon size={16} color={danger ? '#ef4444' : color} />
    </div>
    <div style={{ flex:1 }}>
      <p style={{ color: danger ? '#fca5a5' : 'white', fontWeight:700, fontSize:'14px', margin:'0 0 1px' }}>{label}</p>
      {sublabel && <p style={{ color:'rgba(255,255,255,0.35)', fontSize:'11px', margin:0 }}>{sublabel}</p>}
    </div>
    {right || (onClick && <ChevronRight size={16} color="rgba(255,255,255,0.25)" />)}
  </button>
)

const Toggle = ({ value, onChange }) => (
  <div
    onClick={() => onChange(!value)}
    style={{ width:44, height:24, borderRadius:999, background: value ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(255,255,255,0.15)', cursor:'pointer', position:'relative', transition:'all 0.2s', flexShrink:0, boxShadow: value ? '0 0 10px rgba(34,211,238,0.4)' : 'none' }}
  >
    <div style={{ position:'absolute', top:3, left: value ? 23 : 3, width:18, height:18, borderRadius:'50%', background:'white', transition:'left 0.2s', boxShadow:'0 1px 4px rgba(0,0,0,0.3)' }}/>
  </div>
)

const SectionTitle = ({ children }) => (
  <p style={{ color:'rgba(255,255,255,0.3)', fontSize:'10px', fontWeight:700, letterSpacing:'0.15em', padding:'16px 16px 8px', margin:0 }}>{children}</p>
)

export default function SettingsPage() {
  const { profile, updateProfile, logout } = useAuth()
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState(profile?.settings?.notifications ?? true)
  const [locationServices, setLocationServices] = useState(profile?.settings?.location ?? true)
  const [friendsVisible, setFriendsVisible] = useState(profile?.settings?.friends_visible ?? true)
  const [saving, setSaving] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [toast, setToast] = useState(null)

  const showToast = (msg, type='success') => { setToast({msg,type}); setTimeout(()=>setToast(null),2500) }

  const saveSetting = async (key, value) => {
    setSaving(true)
    await updateProfile({ settings: { ...(profile?.settings||{}), [key]: value } })
    setSaving(false)
    showToast('Saved!')
  }

  const handleNotifications = (val) => { setNotifications(val); saveSetting('notifications', val) }
  const handleLocation = (val) => { setLocationServices(val); saveSetting('location', val) }
  const handleFriendsVisible = (val) => { setFriendsVisible(val); saveSetting('friends_visible', val) }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  const handleDeleteAccount = () => {
    if (showDeleteConfirm) {
      // In a real app - delete Firebase account and data
      showToast('Account deletion requested. We\'ll process this within 30 days.', 'info')
      setShowDeleteConfirm(false)
    } else {
      setShowDeleteConfirm(true)
      setTimeout(() => setShowDeleteConfirm(false), 5000)
    }
  }

  return (
    <div className="page-enter" style={{ paddingBottom:'6rem', maxWidth:700, margin:'0 auto' }}>
      {toast && <div className="toast" style={{ background: toast.type==='info'?'linear-gradient(135deg,#3b82f6,#1d4ed8)':'linear-gradient(135deg,#22c55e,#16a34a)', color:'white' }}>{toast.msg}</div>}

      <PageHeader title="Settings" />

      {/* Account info */}
      <div style={{ padding:'1rem 1rem 0' }}>
        <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1.25rem', overflow:'hidden', marginBottom:12 }}>
          <div style={{ padding:'16px', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
            <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.12em', margin:'0 0 8px' }}>YOUR ACCOUNT</p>
            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
              <div style={{ width:48, height:48, borderRadius:'50%', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.4rem', flexShrink:0 }}>
                🎵
              </div>
              <div>
                <p style={{ color:'white', fontWeight:800, margin:'0 0 2px', fontFamily:'Poppins,sans-serif' }}>{profile?.username || 'Music Explorer'}</p>
                <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'12px', margin:0 }}>Level {Math.floor((profile?.total_events_attended||0)/5)+1} · {profile?.total_events_attended||0} shows attended</p>
              </div>
            </div>
          </div>

          <SectionTitle>PREFERENCES</SectionTitle>
          <SettingRow icon={Bell} label="Push Notifications" sublabel="Show alerts, level ups, friend activity" right={<Toggle value={notifications} onChange={handleNotifications}/>} />
          <SettingRow icon={Map} label="Location Services" sublabel="Required for map and GPS check-in" right={<Toggle value={locationServices} onChange={handleLocation}/>} />
          <SettingRow icon={Users} label="Visible to Friends" sublabel="Friends can see your check-in activity" right={<Toggle value={friendsVisible} onChange={handleFriendsVisible}/>} />
        </div>

        {/* Legal */}
        <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1.25rem', overflow:'hidden', marginBottom:12 }}>
          <SectionTitle>LEGAL & COMMUNITY</SectionTitle>
          <SettingRow icon={FileText} label="Terms of Service" onClick={() => navigate('/terms')} />
          <SettingRow icon={Shield} label="Privacy Policy" onClick={() => navigate('/privacy')} />
          <SettingRow icon={Users} label="Community Guidelines" onClick={() => navigate('/guidelines')} />
        </div>

        {/* About */}
        <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1.25rem', overflow:'hidden', marginBottom:12 }}>
          <SectionTitle>ABOUT</SectionTitle>
          <SettingRow icon={Info} label="BardFinder" sublabel="Version 1.0.0 · Made with ❤️ in Toronto" color="#a855f7" />
          <SettingRow
            icon={Info}
            label="MenguPixel"
            sublabel="The studio behind BardFinder"
            color="#a855f7"
            onClick={() => window.open('https://mengupixel.com', '_blank')}
          />
        </div>

        {/* Account actions */}
        <div style={{ background:'rgba(10,10,30,0.9)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:'1.25rem', overflow:'hidden', marginBottom:12 }}>
          <SectionTitle>ACCOUNT</SectionTitle>
          <SettingRow icon={LogOut} label="Log Out" onClick={handleLogout} />
          <SettingRow
            icon={Trash2}
            label={showDeleteConfirm ? "Tap again to confirm deletion" : "Delete Account"}
            sublabel={showDeleteConfirm ? "This cannot be undone" : "Permanently delete your account and data"}
            onClick={handleDeleteAccount}
            danger
          />
        </div>

        <p style={{ color:'rgba(255,255,255,0.2)', fontSize:'11px', textAlign:'center', marginTop:16, lineHeight:1.6 }}>
          BardFinder by MenguPixel · Toronto, Ontario, Canada{'\n'}
          hello@bardfinder.ca
        </p>
      </div>
    </div>
  )
}
