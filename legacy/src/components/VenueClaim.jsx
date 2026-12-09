import React, { useState } from 'react'
import { useAuth } from '../lib/AuthContext'
import { claimVenue } from '../lib/venueRequests'
import PageHeader from './PageHeader'

export default function VenueClaim({ venue, onClose, onClaimed }) {
  const { user, profile } = useAuth()
  const [form, setForm] = useState({
    contact_name:  profile?.username || '',
    contact_email: user?.email || '',
    contact_phone: '',
    role: 'owner',
  })
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async () => {
    if (!form.contact_name || !form.contact_email) return
    setSubmitting(true)
    setError(null)
    try {
      await claimVenue(user.uid, venue.id, form)
      setDone(true)
      onClaimed?.()
    } catch(e) {
      setError(e.message)
    }
    setSubmitting(false)
  }

  const inputStyle = {
    width:'100%', padding:'11px 14px',
    background:'rgba(255,255,255,0.06)',
    border:'1px solid rgba(255,255,255,0.12)',
    borderRadius:'0.875rem', color:'white',
    fontSize:'14px', outline:'none',
    colorScheme:'dark', boxSizing:'border-box',
  }

  if (done) return (
    <div style={{ padding:'2rem', textAlign:'center' }}>
      <div style={{ fontSize:'3rem', marginBottom:12 }}>✅</div>
      <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.3rem', margin:'0 0 8px' }}>
        Request Submitted!
      </h2>
      <p style={{ color:'rgba(255,255,255,0.5)', fontSize:'13px', lineHeight:1.7, margin:'0 0 20px' }}>
        We'll verify your connection to {venue.name} and activate your venue dashboard within 48 hours.
      </p>
      <button onClick={onClose} style={{ padding:'12px 28px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer' }}>
        Got it!
      </button>
    </div>
  )

  return (
    <div style={{ padding:'1.5rem' }}>
      <div style={{ marginBottom:20 }}>
        <h2 style={{ fontFamily:'Poppins,sans-serif', fontWeight:900, color:'white', fontSize:'1.3rem', margin:'0 0 6px' }}>
          Claim {venue.name}
        </h2>
        <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'13px', margin:0 }}>
          Tell us your role at this venue. We'll verify and activate your dashboard within 48 hours.
        </p>
      </div>

      {error && (
        <div style={{ background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', borderRadius:'0.875rem', padding:'10px 14px', marginBottom:14 }}>
          <p style={{ color:'#fca5a5', fontSize:'13px', margin:0 }}>⚠️ {error}</p>
        </div>
      )}

      <div style={{ display:'flex', flexDirection:'column', gap:12, marginBottom:20 }}>
        <div>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>YOUR ROLE</p>
          <div style={{ display:'flex', gap:8 }}>
            {[['owner','Owner'],['manager','Manager'],['booker','Booker']].map(([val,label]) => (
              <button key={val} onClick={() => setForm({...form, role:val})} style={{ flex:1, padding:'9px', borderRadius:'0.875rem', fontWeight:700, fontSize:'12px', border:'1px solid', cursor:'pointer', background:form.role===val?'rgba(34,211,238,0.15)':'rgba(255,255,255,0.04)', color:form.role===val?'#22d3ee':'rgba(255,255,255,0.5)', borderColor:form.role===val?'rgba(34,211,238,0.5)':'rgba(255,255,255,0.1)' }}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>YOUR NAME</p>
          <input style={inputStyle} value={form.contact_name} onChange={e=>setForm({...form,contact_name:e.target.value})} placeholder="Full name"/>
        </div>

        <div>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>CONTACT EMAIL</p>
          <input style={inputStyle} value={form.contact_email} onChange={e=>setForm({...form,contact_email:e.target.value})} placeholder="your@email.com" type="email"/>
        </div>

        <div>
          <p style={{ color:'rgba(255,255,255,0.4)', fontSize:'10px', fontWeight:700, letterSpacing:'0.1em', margin:'0 0 6px' }}>PHONE (optional)</p>
          <input style={inputStyle} value={form.contact_phone} onChange={e=>setForm({...form,contact_phone:e.target.value})} placeholder="(416) 555-0123" type="tel"/>
        </div>
      </div>

      <div style={{ background:'rgba(251,191,36,0.08)', border:'1px solid rgba(251,191,36,0.2)', borderRadius:'0.875rem', padding:'10px 14px', marginBottom:16 }}>
        <p style={{ color:'rgba(255,255,255,0.5)', fontSize:'12px', margin:0, lineHeight:1.6 }}>
          📋 We'll verify your connection to {venue.name} before activating your dashboard. This usually takes less than 48 hours.
        </p>
      </div>

      <div style={{ display:'flex', gap:8 }}>
        <button onClick={handleSubmit} disabled={submitting || !form.contact_name || !form.contact_email} style={{ flex:2, padding:'13px', background:'linear-gradient(135deg,#22d3ee,#3b82f6)', border:'none', borderRadius:999, color:'white', fontWeight:800, fontSize:'14px', cursor:'pointer', opacity:submitting?0.7:1, fontFamily:'Poppins,sans-serif' }}>
          {submitting ? 'Submitting...' : 'Submit Claim'}
        </button>
        <button onClick={onClose} style={{ flex:1, padding:'13px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:999, color:'rgba(255,255,255,0.5)', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>
          Cancel
        </button>
      </div>
    </div>
  )
}
