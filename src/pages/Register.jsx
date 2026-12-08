import React, { useState } from 'react'
import { useAuth } from '../lib/AuthContext'
import { useNavigate } from 'react-router-dom'
import { db } from '../lib/firebase'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'

const GENRES = ['rock','pop','jazz','blues','country','electronic','hip_hop','reggae','folk','classical','indie','punk','metal','r&b','alternative']
const VENUE_TYPES = ['bar','club','concert_hall','restaurant','outdoor_space','cafe','theater']

export default function RegisterPage() {
  const { user, updateProfile } = useAuth()
  const navigate = useNavigate()
  const [type, setType] = useState(null) // 'artist' | 'venue'
  const [form, setForm] = useState({ name: '', genre: 'indie', bio: '', instagram: '', facebook: '', website: '', spotify: '', apple_music: '', bandcamp: '', soundcloud: '', address: '', venue_type: 'bar', phone: '' })
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  const handleSubmit = async () => {
    if (!form.name) return
    setLoading(true)
    try {
      if (type === 'artist') {
        await setDoc(doc(db, 'artists', user.uid), {
          uid: user.uid,
          artist_name: form.name,
          genre: form.genre,
          bio: form.bio,
          instagram: form.instagram,
          facebook: form.facebook,
          website: form.website,
          spotify: form.spotify,
          apple_music: form.apple_music,
          bandcamp: form.bandcamp,
          soundcloud: form.soundcloud,
          is_artist: true,
          created_at: serverTimestamp(),
        })
        await updateProfile({ is_artist: true, artist_name: form.name, music_links: { spotify: form.spotify, apple_music: form.apple_music, bandcamp: form.bandcamp, soundcloud: form.soundcloud, instagram: form.instagram, website: form.website } })
      } else {
        await setDoc(doc(db, 'venue_registrations', user.uid + '_' + Date.now()), {
          owner_uid: user.uid,
          name: form.name,
          venue_type: form.venue_type,
          address: form.address,
          phone: form.phone,
          website: form.website,
          instagram: form.instagram,
          facebook: form.facebook,
          bio: form.bio,
          approved: false,
          created_at: serverTimestamp(),
        })
      }
      setDone(true)
    } catch (e) { console.error(e) }
    setLoading(false)
  }

  const inputStyle = { width: '100%', padding: '10px 14px', borderRadius: '0.75rem', border: '1px solid rgba(34,211,238,0.3)', background: '#1e293b', color: 'white', colorScheme: 'dark', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }
  const labelStyle = { color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 4, display: 'block' }
  const cardStyle = { background: 'rgba(10,10,30,0.85)', backdropFilter: 'blur(12px)', border: '1px solid rgba(34,211,238,0.2)', borderRadius: '1.25rem', padding: '1.5rem' }

  if (done) return (
    <div style={{ padding: '2rem 1rem', maxWidth: 500, margin: '0 auto', textAlign: 'center' }}>
      <div style={cardStyle}>
        <div style={{ fontSize: '3rem', marginBottom: 12 }}>🎉</div>
        <h2 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 900, marginBottom: 8 }}>
          {type === 'artist' ? 'You\'re registered as an artist!' : 'Venue submitted for review!'}
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', marginBottom: 20 }}>
          {type === 'artist' ? 'Promoters can now find and invite you to events.' : 'We\'ll review your venue and add it to the map within 24 hours.'}
        </p>
        <button onClick={() => navigate('/profile')} style={{ width: '100%', padding: '12px', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)', border: 'none', borderRadius: 999, color: 'white', fontWeight: 800, fontSize: '14px', cursor: 'pointer' }}>
          Back to Profile
        </button>
      </div>
    </div>
  )

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 560, margin: '0 auto' }}>
      <button onClick={() => navigate(-1)} style={{ color: 'rgba(255,255,255,0.5)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '13px', marginBottom: 16 }}>← Back</button>

      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.8rem' }}>📋 Register</h1>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>List yourself on BardFinder</p>
      </div>

      {!type ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', textAlign: 'center', marginBottom: 8 }}>I want to register as...</p>
          <button onClick={() => setType('artist')} style={{ padding: '20px', background: 'rgba(10,10,30,0.85)', border: '2px solid rgba(34,211,238,0.3)', borderRadius: '1.25rem', color: 'white', cursor: 'pointer', textAlign: 'left' }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>🎸</div>
            <h3 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 800, margin: '0 0 4px', fontSize: '1.1rem' }}>Artist / Band</h3>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', margin: 0 }}>Get discovered by promoters and join multi-band events</p>
          </button>
          <button onClick={() => setType('venue')} style={{ padding: '20px', background: 'rgba(10,10,30,0.85)', border: '2px solid rgba(168,85,247,0.3)', borderRadius: '1.25rem', color: 'white', cursor: 'pointer', textAlign: 'left' }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>🏛️</div>
            <h3 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 800, margin: '0 0 4px', fontSize: '1.1rem' }}>Venue / Bar / Space</h3>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', margin: 0 }}>Add your venue to the map and list your events</p>
          </button>
        </div>
      ) : (
        <div style={cardStyle}>
          <h2 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, marginBottom: 20, fontSize: '1.1rem' }}>
            {type === 'artist' ? '🎸 Artist Registration' : '🏛️ Venue Registration'}
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={labelStyle}>{type === 'artist' ? 'ARTIST / BAND NAME *' : 'VENUE NAME *'}</label>
              <input style={inputStyle} value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder={type === 'artist' ? 'Your band name' : 'Your venue name'} />
            </div>

            {type === 'artist' && (
              <div>
                <label style={labelStyle}>MAIN GENRE *</label>
                <select style={inputStyle} value={form.genre} onChange={e => setForm({...form, genre: e.target.value})}>
                  {GENRES.map(g => <option key={g} value={g}>{g.replace('_',' ')}</option>)}
                </select>
              </div>
            )}

            {type === 'venue' && (
              <>
                <div>
                  <label style={labelStyle}>VENUE TYPE *</label>
                  <select style={inputStyle} value={form.venue_type} onChange={e => setForm({...form, venue_type: e.target.value})}>
                    {VENUE_TYPES.map(t => <option key={t} value={t}>{t.replace('_',' ')}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>ADDRESS *</label>
                  <input style={inputStyle} value={form.address} onChange={e => setForm({...form, address: e.target.value})} placeholder="123 Queen St W, Toronto" />
                </div>
                <div>
                  <label style={labelStyle}>PHONE</label>
                  <input style={inputStyle} value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} placeholder="(416) 555-0123" />
                </div>
              </>
            )}

            <div>
              <label style={labelStyle}>BIO / DESCRIPTION</label>
              <textarea style={{...inputStyle, minHeight: 80, resize: 'vertical'}} value={form.bio} onChange={e => setForm({...form, bio: e.target.value})} placeholder={type === 'artist' ? 'Tell people about your music...' : 'Tell people about your venue...'} />
            </div>

            <div>
              <label style={labelStyle}>INSTAGRAM</label>
              <input style={inputStyle} value={form.instagram} onChange={e => setForm({...form, instagram: e.target.value})} placeholder="@yourhandle" />
            </div>

            <div>
              <label style={labelStyle}>{type === 'artist' ? 'FACEBOOK' : 'FACEBOOK PAGE'}</label>
              <input style={inputStyle} value={form.facebook} onChange={e => setForm({...form, facebook: e.target.value})} placeholder="facebook.com/yourpage" />
            </div>

            <div>
              <label style={labelStyle}>WEBSITE</label>
              <input style={inputStyle} value={form.website} onChange={e => setForm({...form, website: e.target.value})} placeholder="https://yoursite.com" />
            </div>

            {type === 'artist' && (
              <>
                <div style={{ paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.08)', marginTop: 6 }}>
                  <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', margin: '10px 0 0' }}>WHERE CAN PEOPLE LISTEN?</p>
                </div>
                <div>
                  <label style={labelStyle}>🎧 SPOTIFY</label>
                  <input style={inputStyle} value={form.spotify} onChange={e => setForm({...form, spotify: e.target.value})} placeholder="https://open.spotify.com/artist/..." />
                </div>
                <div>
                  <label style={labelStyle}>🍎 APPLE MUSIC</label>
                  <input style={inputStyle} value={form.apple_music} onChange={e => setForm({...form, apple_music: e.target.value})} placeholder="https://music.apple.com/artist/..." />
                </div>
                <div>
                  <label style={labelStyle}>🎵 BANDCAMP</label>
                  <input style={inputStyle} value={form.bandcamp} onChange={e => setForm({...form, bandcamp: e.target.value})} placeholder="https://yourname.bandcamp.com" />
                </div>
                <div>
                  <label style={labelStyle}>☁️ SOUNDCLOUD</label>
                  <input style={inputStyle} value={form.soundcloud} onChange={e => setForm({...form, soundcloud: e.target.value})} placeholder="https://soundcloud.com/yourname" />
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            <button onClick={() => setType(null)} style={{ flex: 1, padding: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 999, color: 'rgba(255,255,255,0.6)', fontWeight: 700, fontSize: '14px', cursor: 'pointer' }}>← Back</button>
            <button onClick={handleSubmit} disabled={loading || !form.name} style={{ flex: 2, padding: '12px', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)', border: 'none', borderRadius: 999, color: 'white', fontWeight: 800, fontSize: '14px', cursor: 'pointer', opacity: !form.name ? 0.5 : 1 }}>
              {loading ? 'Submitting...' : type === 'artist' ? '🎸 Register as Artist' : '🏛️ Submit Venue'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
