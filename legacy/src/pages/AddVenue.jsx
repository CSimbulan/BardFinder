import React, { useState, useRef } from 'react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../lib/AuthContext'
import { useNavigate } from 'react-router-dom'
import { db } from '../lib/firebase'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'

const VENUE_TYPES = [
  { value: 'bar',           label: '🍺 Bar / Pub',             desc: 'A bar or pub with live music',              secure: false },
  { value: 'club',          label: '🌃 Club / Nightclub',       desc: 'A nightclub or dance venue',                secure: false },
  { value: 'concert_hall',  label: '🏛️ Concert Hall',           desc: 'A dedicated performance space',             secure: false },
  { value: 'restaurant',    label: '🍽️ Restaurant',             desc: 'A restaurant with live music',              secure: false },
  { value: 'cafe',          label: '☕ Cafe',                   desc: 'A cafe with performances',                  secure: false },
  { value: 'outdoor_space', label: '🌳 Outdoor / Park',         desc: 'Parks, plazas, public squares',             secure: false },
  { value: 'theater',       label: '🎭 Theatre',                desc: 'A theatre or performing arts space',        secure: false },
  { value: 'popup',         label: '⚡ Pop-Up Event',           desc: 'Temporary or one-time space',               secure: true  },
  { value: 'house_show',    label: '🏠 House Show',             desc: 'Private home, backyard or warehouse',       secure: true  },
  { value: 'busker_spot',   label: '🎸 Busker Spot',            desc: 'Street corner, subway, market',             secure: false },
]

export default function AddVenuePage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [detecting, setDetecting] = useState(false)
  const [form, setForm] = useState({
    venue_type: '',
    name: '',
    address: '',
    description: '',
    phone: '',
    website: '',
    instagram: '',
    facebook: '',
    event_date: '',
    capacity: '',
    // Location
    latitude: null,
    longitude: null,
    // Security confirmations
    confirm_18_plus: false,
    confirm_legal: false,
    confirm_accurate: false,
    // Social verification
    social_link: '',
  })

  const isSecure = VENUE_TYPES.find(t => t.value === form.venue_type)?.secure || false
  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const detectLocation = () => {
    setDetecting(true)
    navigator.geolocation?.getCurrentPosition(
      p => {
        set('latitude', p.coords.latitude)
        set('longitude', p.coords.longitude)
        setDetecting(false)
      },
      () => { setError('Could not detect location. Please enter address manually.'); setDetecting(false) }
    )
  }

  const canProceedStep1 = form.name.trim().length > 0
  const canProceedStep2 = form.address.trim().length > 0
  const canSubmit = form.confirm_accurate &&
    (!isSecure || (form.confirm_18_plus && form.confirm_legal && form.social_link.trim().length > 0))

  const handleSubmit = async () => {
    if (!canSubmit) return
    setLoading(true)
    setError(null)
    try {
      await addDoc(collection(db, 'venue_submissions'), {
        // Venue info
        venue_type: form.venue_type,
        name: form.name,
        address: form.address,
        description: form.description,
        phone: form.phone,
        website: form.website,
        instagram: form.instagram,
        facebook: form.facebook,
        event_date: form.event_date,
        capacity: form.capacity,
        latitude: form.latitude,
        longitude: form.longitude,
        social_link: form.social_link,

        // Security — legal paper trail
        is_secure_venue_type: isSecure,
        confirmations: {
          confirm_18_plus: form.confirm_18_plus,
          confirm_legal: form.confirm_legal,
          confirm_accurate: form.confirm_accurate,
          confirmed_at: new Date().toISOString(),
        },

        // Who submitted
        submitted_by: {
          uid: user?.uid,
          email: user?.email,
          display_name: user?.displayName,
          username: profile?.username || null,
        },

        // Status
        status: 'pending', // pending | approved | rejected
        auto_approve_eligible: !isSecure, // bars/restaurants can be auto-approved
        created_at: serverTimestamp(),
      })
      setStep(3)
    } catch (e) {
      setError('Something went wrong. Please try again.')
      console.error(e)
    }
    setLoading(false)
  }

  const inputStyle = {
    width: '100%', padding: '11px 14px', borderRadius: '0.75rem',
    border: '1px solid rgba(34,211,238,0.3)',
    background: '#1e293b', color: 'white', colorScheme: 'dark',
    fontSize: '14px', outline: 'none', boxSizing: 'border-box',
  }
  const labelStyle = {
    color: 'rgba(255,255,255,0.5)', fontSize: '11px',
    fontWeight: 700, letterSpacing: '0.1em', marginBottom: 4, display: 'block',
  }
  const cardStyle = {
    background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)',
    border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem',
    padding: '1.5rem', marginBottom: 14,
  }

  const Checkbox = ({ keyName, label, sublabel }) => (
    <button onClick={() => set(keyName, !form[keyName])} style={{
      display: 'flex', alignItems: 'flex-start', gap: 12,
      background: form[keyName] ? 'rgba(34,211,238,0.08)' : 'rgba(255,255,255,0.02)',
      border: `1px solid ${form[keyName] ? 'rgba(34,211,238,0.4)' : 'rgba(255,255,255,0.08)'}`,
      borderRadius: '0.75rem', padding: '12px 14px', cursor: 'pointer', textAlign: 'left', width: '100%',
    }}>
      <div style={{
        width: 22, height: 22, borderRadius: 6, flexShrink: 0, marginTop: 1,
        border: `2px solid ${form[keyName] ? '#22d3ee' : 'rgba(255,255,255,0.2)'}`,
        background: form[keyName] ? '#22d3ee' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s',
      }}>
        {form[keyName] && <span style={{ color: 'white', fontSize: '13px', fontWeight: 900 }}>✓</span>}
      </div>
      <div>
        <p style={{ color: 'white', fontWeight: 700, margin: '0 0 2px', fontSize: '13px' }}>{label}</p>
        {sublabel && <p style={{ color: 'rgba(255,255,255,0.4)', margin: 0, fontSize: '12px', lineHeight: 1.4 }}>{sublabel}</p>}
      </div>
    </button>
  )

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 560, margin: '0 auto' }}>
      <button onClick={() => step > 0 && step < 3 ? setStep(s => s - 1) : navigate(-1)} style={{ color: 'rgba(255,255,255,0.5)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '13px', marginBottom: 16 }}>
        ← Back
      </button>

      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.8rem' }}>📍 Add Your Venue</h1>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>Bars, parks, pop-ups, house shows — all welcome</p>
      </div>

      {/* Step indicator */}
      {step < 3 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 24 }}>
          {['Type','Details','Verify'].map((s, i) => (
            <React.Fragment key={s}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%', fontWeight: 800, fontSize: '12px',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white',
                background: step >= i ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(255,255,255,0.1)',
                border: `2px solid ${step >= i ? '#22d3ee' : 'rgba(255,255,255,0.15)'}`,
              }}>{i + 1}</div>
              {i < 2 && <div style={{ width: 40, height: 2, background: step > i ? '#22d3ee' : 'rgba(255,255,255,0.1)', borderRadius: 2 }} />}
            </React.Fragment>
          ))}
        </div>
      )}

      {error && (
        <div style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: '0.75rem', padding: '10px 14px', color: '#fca5a5', fontSize: '13px', marginBottom: 16 }}>
          {error}
        </div>
      )}

      {/* ── STEP 0: Type ── */}
      {step === 0 && (
        <div style={cardStyle}>
          <h2 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 4, fontSize: '1.1rem' }}>What kind of space is it?</h2>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', marginBottom: 16 }}>Pick the type that best describes your venue</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {VENUE_TYPES.map(t => (
              <button key={t.value} onClick={() => { set('venue_type', t.value); setStep(1) }} style={{
                padding: '12px 16px', textAlign: 'left', cursor: 'pointer',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '0.75rem', color: 'white',
                display: 'flex', alignItems: 'center', gap: 12,
                transition: 'all 0.15s',
              }}>
                <span style={{ fontSize: '1.4rem', flexShrink: 0 }}>{t.label.split(' ')[0]}</span>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: '14px' }}>{t.label.slice(t.label.indexOf(' ') + 1)}</p>
                  <p style={{ margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.4)' }}>{t.desc}</p>
                </div>
                {t.secure && (
                  <span style={{ background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.3)', borderRadius: 999, padding: '2px 8px', fontSize: '10px', color: '#fbbf24', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    ID required
                  </span>
                )}
                <span style={{ color: '#22d3ee', fontSize: '14px' }}>→</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── STEP 1: Details ── */}
      {step === 1 && (
        <div>
          {/* Security badge for house shows / pop-ups */}
          {isSecure && (
            <div style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.25)', borderRadius: '1rem', padding: '12px 16px', marginBottom: 14, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>🔒</span>
              <div>
                <p style={{ color: '#fbbf24', fontWeight: 700, margin: '0 0 2px', fontSize: '13px' }}>Enhanced verification required</p>
                <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', margin: 0, lineHeight: 1.5 }}>
                  House shows and pop-ups require a social media link and identity confirmation before going live on the map. This keeps the community safe.
                </p>
              </div>
            </div>
          )}

          <div style={cardStyle}>
            <h2 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 20, fontSize: '1.1rem' }}>
              {VENUE_TYPES.find(t => t.value === form.venue_type)?.label} Details
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

              <div>
                <label style={labelStyle}>VENUE / EVENT NAME *</label>
                <input style={inputStyle} value={form.name} onChange={e => set('name', e.target.value)}
                  placeholder={
                    form.venue_type === 'house_show' ? 'e.g. The Basement Sessions' :
                    form.venue_type === 'popup' ? 'e.g. Queen West Summer Pop-Up' :
                    form.venue_type === 'busker_spot' ? 'e.g. Kensington Morning Sessions' :
                    'e.g. The Rusty Anchor'
                  } />
              </div>

              <div>
                <label style={labelStyle}>DESCRIPTION *</label>
                <textarea style={{ ...inputStyle, minHeight: 90, resize: 'vertical' }}
                  value={form.description} onChange={e => set('description', e.target.value)}
                  placeholder={
                    form.venue_type === 'house_show' ? 'e.g. Monthly basement show, all ages, BYOB, intimate punk/indie vibe. Max 40 people.' :
                    form.venue_type === 'popup' ? 'e.g. One-night outdoor pop-up in Trinity Bellwoods. Food trucks, 3 bands, free entry.' :
                    form.venue_type === 'busker_spot' ? 'e.g. Acoustic sets every Saturday morning at the corner of Augusta & Baldwin.' :
                    'Tell people what makes this place special for live music...'
                  } />
              </div>

              <div>
                <label style={labelStyle}>ADDRESS *</label>
                <input style={inputStyle} value={form.address} onChange={e => set('address', e.target.value)}
                  placeholder={
                    form.venue_type === 'house_show' ? 'General area only e.g. Ossington & Dundas, Toronto' :
                    form.venue_type === 'outdoor_space' || form.venue_type === 'popup' ? 'e.g. Trinity Bellwoods Park, Toronto' :
                    'e.g. 123 Queen St W, Toronto, ON'
                  } />
                {form.venue_type === 'house_show' && (
                  <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', marginTop: 4 }}>
                    🔒 Exact address won't be shown publicly — only the neighbourhood pin
                  </p>
                )}
              </div>

              {/* GPS detect */}
              <button onClick={detectLocation} disabled={detecting} style={{
                padding: '10px 14px',
                background: form.latitude ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${form.latitude ? 'rgba(34,197,94,0.4)' : 'rgba(255,255,255,0.1)'}`,
                borderRadius: '0.75rem',
                color: form.latitude ? '#86efac' : 'rgba(255,255,255,0.5)',
                fontWeight: 700, fontSize: '13px', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}>
                📍 {detecting ? 'Detecting...' : form.latitude ? `Location pinned! (${form.latitude.toFixed(4)}, ${form.longitude.toFixed(4)})` : 'Pin my exact location (optional — stand at the venue)'}
              </button>

              {(form.venue_type === 'popup' || form.venue_type === 'house_show') && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={labelStyle}>EVENT DATE *</label>
                    <input type="date" style={inputStyle} value={form.event_date} onChange={e => set('event_date', e.target.value)} />
                  </div>
                  <div>
                    <label style={labelStyle}>MAX CAPACITY</label>
                    <input type="number" style={inputStyle} value={form.capacity} onChange={e => set('capacity', e.target.value)} placeholder="e.g. 50" />
                  </div>
                </div>
              )}

              <div>
                <label style={labelStyle}>PHONE (optional)</label>
                <input style={inputStyle} value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="(416) 555-0123" />
              </div>

              <div>
                <label style={labelStyle}>WEBSITE (optional)</label>
                <input style={inputStyle} value={form.website} onChange={e => set('website', e.target.value)} placeholder="https://yoursite.com" />
              </div>

              <div>
                <label style={labelStyle}>INSTAGRAM (optional)</label>
                <input style={inputStyle} value={form.instagram} onChange={e => set('instagram', e.target.value)} placeholder="@yourhandle" />
              </div>

              <div>
                <label style={labelStyle}>FACEBOOK (optional)</label>
                <input style={inputStyle} value={form.facebook} onChange={e => set('facebook', e.target.value)} placeholder="facebook.com/yourpage" />
              </div>
            </div>

            <button
              onClick={() => { if (!canProceedStep1) { setError('Please fill in name and description'); return }; setError(null); setStep(2) }}
              style={{
                marginTop: 20, width: '100%', padding: '13px',
                background: canProceedStep1 ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(255,255,255,0.1)',
                border: 'none', borderRadius: 999, color: 'white',
                fontWeight: 800, fontSize: '15px', cursor: canProceedStep1 ? 'pointer' : 'not-allowed',
                fontFamily: 'Poppins,sans-serif', opacity: canProceedStep1 ? 1 : 0.5,
              }}>
              Next: Verify & Submit →
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 2: Verify ── */}
      {step === 2 && (
        <div>
          {/* Social link for secure venues */}
          {isSecure && (
            <div style={cardStyle}>
              <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 4, fontSize: '1rem' }}>
                🔗 Social Media Verification
              </h3>
              <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', marginBottom: 14, lineHeight: 1.5 }}>
                Paste a link to your Instagram post, Facebook event, or any public page that shows this event is real. We'll review it before approving.
              </p>
              <div>
                <label style={labelStyle}>SOCIAL MEDIA / EVENT LINK *</label>
                <input
                  style={inputStyle}
                  value={form.social_link}
                  onChange={e => set('social_link', e.target.value)}
                  placeholder="e.g. instagram.com/p/abc123 or facebook.com/events/..."
                />
                <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', marginTop: 4 }}>
                  Must show the event name, date, and location. Private accounts won't be accepted.
                </p>
              </div>
            </div>
          )}

          {/* Confirmations */}
          <div style={cardStyle}>
            <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 4, fontSize: '1rem' }}>
              ✅ Confirm Before Submitting
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', marginBottom: 14 }}>
              Please read and confirm each of the following:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Checkbox
                keyName="confirm_accurate"
                label="All information I've provided is accurate and truthful"
                sublabel="Fake or misleading submissions will result in a permanent ban from BardFinder"
              />
              {isSecure && (
                <>
                  <Checkbox
                    keyName="confirm_18_plus"
                    label="I confirm I am 18 years of age or older"
                    sublabel="This confirmation is recorded with your name, email, and timestamp as a legal record"
                  />
                  <Checkbox
                    keyName="confirm_legal"
                    label="I have permission to host or list this event and take full legal responsibility"
                    sublabel={
                      form.venue_type === 'house_show'
                        ? "I am the host or have explicit permission from the property owner"
                        : "I am the organizer or have permission from the venue/property owner"
                    }
                  />
                </>
              )}
            </div>
          </div>

          {/* Legal paper trail notice */}
          <div style={{ background: 'rgba(10,10,30,0.6)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '1rem', padding: '14px 16px', marginBottom: 14 }}>
            <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: '12px', margin: 0, lineHeight: 1.6 }}>
              🔒 <strong style={{ color: 'rgba(255,255,255,0.5)' }}>Your submission is recorded.</strong> By submitting, we securely store your name (<strong style={{ color: 'rgba(255,255,255,0.5)' }}>{user?.displayName}</strong>), email (<strong style={{ color: 'rgba(255,255,255,0.5)' }}>{user?.email}</strong>), and the exact time of this submission as a legal record. This information is never shared publicly.
            </p>
          </div>

          {/* Review notice */}
          <div style={{ background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.15)', borderRadius: '1rem', padding: '14px 16px', marginBottom: 14 }}>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', margin: 0, lineHeight: 1.6 }}>
              ⏱️ {isSecure
                ? 'House shows and pop-ups are manually reviewed — usually within 24 hours. We\'ll check your social link and confirm the event is legitimate before approving.'
                : 'Bars and established venues are reviewed quickly — usually within a few hours. If your venue matches Google Places it may be approved automatically.'}
            </p>
          </div>

          <button
            onClick={handleSubmit}
            disabled={loading || !canSubmit}
            style={{
              width: '100%', padding: '14px',
              background: canSubmit ? 'linear-gradient(135deg,#22d3ee,#3b82f6)' : 'rgba(255,255,255,0.1)',
              border: 'none', borderRadius: 999, color: 'white',
              fontWeight: 800, fontSize: '15px',
              cursor: canSubmit && !loading ? 'pointer' : 'not-allowed',
              fontFamily: 'Poppins,sans-serif', opacity: canSubmit && !loading ? 1 : 0.5,
              transition: 'all 0.2s',
            }}>
            {loading ? 'Submitting...' : '📍 Submit for Review'}
          </button>
        </div>
      )}

      {/* ── STEP 3: Done ── */}
      {step === 3 && (
        <div style={{ ...cardStyle, textAlign: 'center' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: 12 }}>🎉</div>
          <h2 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 900, marginBottom: 8, fontSize: '1.4rem' }}>
            Submitted!
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', marginBottom: 6, lineHeight: 1.6 }}>
            <strong style={{ color: 'white' }}>{form.name}</strong> has been submitted for review.
          </p>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', marginBottom: 20, lineHeight: 1.6 }}>
            {isSecure
              ? "We'll review your social media link and confirm the event details. You'll see it on the map within 24 hours if approved!"
              : "If your venue matches our records it may be approved automatically. Otherwise we'll review it within a few hours!"}
          </p>

          <div style={{ background: 'rgba(34,211,238,0.08)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: '0.75rem', padding: '10px 16px', marginBottom: 24, display: 'inline-block' }}>
            <p style={{ color: '#22d3ee', fontWeight: 700, fontSize: '12px', margin: 0 }}>
              {VENUE_TYPES.find(t => t.value === form.venue_type)?.label} · {form.address}
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button onClick={() => navigate('/map')} style={{
              padding: '13px', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)',
              border: 'none', borderRadius: 999, color: 'white',
              fontWeight: 800, fontSize: '14px', cursor: 'pointer',
            }}>🗺️ Back to Map</button>
            <button onClick={() => { setStep(0); setForm({ venue_type:'', name:'', address:'', description:'', phone:'', website:'', instagram:'', facebook:'', event_date:'', capacity:'', latitude:null, longitude:null, confirm_18_plus:false, confirm_legal:false, confirm_accurate:false, social_link:'' }) }} style={{
              padding: '13px', background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)', borderRadius: 999,
              color: 'rgba(255,255,255,0.6)', fontWeight: 700, fontSize: '14px', cursor: 'pointer',
            }}>+ Submit Another Venue</button>
          </div>
        </div>
      )}
    </div>
  )
}
