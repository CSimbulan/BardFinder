import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { db } from '../lib/firebase'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { TEST_FRIEND, TEST_EVENT, TEST_QR_VALUE, TEST_RSVPS } from '../data/testData'
import { TORONTO_EVENTS } from '../data/mockData'
import QRScanner from '../components/map/QRScanner'

export default function TestModePage() {
  const { user, profile, updateProfile } = useAuth()
  const navigate = useNavigate()
  const [status, setStatus] = useState({})
  const [showQR, setShowQR] = useState(false)
  const [checkInMsg, setCheckInMsg] = useState(null)
  const [loading, setLoading] = useState(false)

  const log = (key, msg, type = 'success') => setStatus(s => ({ ...s, [key]: { msg, type } }))

  // Step 1: Add mock friend
  const addMockFriend = async () => {
    setLoading(true)
    try {
      // Create friend's profile in Firestore
      await setDoc(doc(db, 'profiles', TEST_FRIEND.uid), {
        ...TEST_FRIEND,
        created_at: serverTimestamp(),
      })
      // Create friendship
      await setDoc(doc(db, 'friendships', `${user.uid}_${TEST_FRIEND.uid}`), {
        user_ids: [user.uid, TEST_FRIEND.uid],
        from_uid: user.uid,
        to_uid: TEST_FRIEND.uid,
        status: 'accepted', // already accepted
        created_at: serverTimestamp(),
      })
      log('friend', `✅ ${TEST_FRIEND.username} added as your friend!`)
    } catch (e) { log('friend', `❌ Error: ${e.message}`, 'error') }
    setLoading(false)
  }

  // Step 2: RSVP to today's shows
  const addRSVPs = async () => {
    setLoading(true)
    try {
      for (const eventId of TEST_RSVPS) {
        const e = TORONTO_EVENTS.find(ev => ev.id === eventId)
        if (!e) continue
        await setDoc(doc(db, 'rsvps', `${user.uid}_${eventId}`), {
          user_uid: user.uid,
          event_id: eventId,
          artist_name: e.artist_name,
          venue_id: e.venue_id,
          date: e.date,
          start_time: e.start_time,
          ticket_price: 0, // free for you as creator!
          genre: e.genre,
          created_at: serverTimestamp(),
        })
      }
      log('rsvp', `✅ RSVP'd to PUP @ El Mocambo & BadBadNotGood @ Rivoli — both FREE for you!`)
    } catch (e) { log('rsvp', `❌ Error: ${e.message}`, 'error') }
    setLoading(false)
  }

  // Step 3: Create test master event
  const createTestEvent = async () => {
    setLoading(true)
    try {
      await setDoc(doc(db, 'master_events', TEST_EVENT.id), {
        ...TEST_EVENT,
        promoter_uid: user.uid,
        created_at: serverTimestamp(),
      })
      log('event', `✅ Test event created! Code: ${TEST_EVENT.invite_code}`)
    } catch (e) { log('event', `❌ Error: ${e.message}`, 'error') }
    setLoading(false)
  }

  // Step 4: Add points so you can test the store
  const addPoints = async () => {
    setLoading(true)
    try {
      await updateProfile({ points: (profile?.points || 0) + 500, coins: (profile?.coins || 0) + 20 })
      log('points', `✅ Added 500 points and 20 coins to your account!`)
    } catch (e) { log('points', `❌ Error: ${e.message}`, 'error') }
    setLoading(false)
  }

  // QR scan handler
  const handleQRScan = async (data) => {
    setShowQR(false)
    const pts = 25
    await updateProfile({ points: (profile?.points || 0) + pts })
    setCheckInMsg(`🎉 Checked in! +${pts} points earned`)
    setTimeout(() => setCheckInMsg(null), 5000)
  }

  const cardStyle = {
    background: 'rgba(10,10,30,0.85)', border: '1px solid rgba(34,211,238,0.2)',
    borderRadius: '1.25rem', padding: '1.25rem', marginBottom: 12,
  }

  const steps = [
    {
      key: 'friend',
      num: '1',
      title: 'Add Mock Friend',
      desc: `Adds "${TEST_FRIEND.username}" as an accepted friend so you can test the Friends page and trophy comparison`,
      action: addMockFriend,
      btn: '+ Add Mock Friend',
      color: '#a855f7',
    },
    {
      key: 'rsvp',
      num: '2',
      title: "RSVP to Today's Shows",
      desc: 'Saves PUP @ El Mocambo and BadBadNotGood @ Rivoli to your My Events → Going tab. Ticket price set to FREE since you\'re the creator!',
      action: addRSVPs,
      btn: '✅ RSVP Me (Free)',
      color: '#22c55e',
    },
    {
      key: 'event',
      num: '3',
      title: 'Create Test Event + QR Code',
      desc: `Creates "Queen West Punk Night" at The Horseshoe with invite code TEST99. You'll be able to manage it from My Events and scan the QR code below`,
      action: createTestEvent,
      btn: '🎤 Create Test Event',
      color: '#22d3ee',
    },
    {
      key: 'points',
      num: '4',
      title: 'Add Test Points + Coins',
      desc: 'Adds 500 points and 20 coins to your account so you can try buying items in the Store',
      action: addPoints,
      btn: '⭐ Add Points & Coins',
      color: '#fbbf24',
    },
  ]

  return (
    <div style={{ padding: '1rem 1rem 6rem', maxWidth: 560, margin: '0 auto' }}>
      {showQR && <QRScanner onScan={handleQRScan} onClose={() => setShowQR(false)} />}

      {checkInMsg && (
        <div style={{ position: 'fixed', top: 20, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)', color: 'white', borderRadius: 999, padding: '12px 24px', fontWeight: 700, fontSize: '14px', zIndex: 200, boxShadow: '0 8px 24px rgba(0,0,0,0.4)', whiteSpace: 'nowrap', fontFamily: 'Poppins,sans-serif' }}>
          {checkInMsg}
        </div>
      )}

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>🧪</div>
        <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.8rem', margin: '0 0 4px' }}>Test Mode</h1>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>Set up your test scenario — remove before launch!</p>
        <div style={{ display: 'inline-block', background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 999, padding: '4px 14px', marginTop: 8 }}>
          <span style={{ color: '#fca5a5', fontWeight: 700, fontSize: '12px' }}>⚠️ Test data only — revert when done</span>
        </div>
      </div>

      {/* Steps */}
      {steps.map(step => (
        <div key={step.key} style={cardStyle}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: `rgba(${step.color === '#a855f7' ? '168,85,247' : step.color === '#22c55e' ? '34,197,94' : step.color === '#22d3ee' ? '34,211,238' : '251,191,36'},0.2)`, border: `2px solid ${step.color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, color: step.color, fontSize: '14px', flexShrink: 0 }}>
              {step.num}
            </div>
            <div style={{ flex: 1 }}>
              <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, margin: '0 0 4px', fontSize: '0.95rem' }}>{step.title}</h3>
              <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', margin: '0 0 12px', lineHeight: 1.5 }}>{step.desc}</p>
              {status[step.key] && (
                <div style={{ background: status[step.key].type === 'error' ? 'rgba(239,68,68,0.15)' : 'rgba(34,197,94,0.15)', border: `1px solid ${status[step.key].type === 'error' ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}`, borderRadius: '0.5rem', padding: '6px 10px', fontSize: '12px', color: status[step.key].type === 'error' ? '#fca5a5' : '#86efac', marginBottom: 10 }}>
                  {status[step.key].msg}
                </div>
              )}
              <button onClick={step.action} disabled={loading} style={{ padding: '8px 16px', background: step.color, border: 'none', borderRadius: 999, color: 'white', fontWeight: 700, fontSize: '12px', cursor: 'pointer', opacity: loading ? 0.6 : 1 }}>
                {step.btn}
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* QR Code test */}
      <div style={{ ...cardStyle, border: '1px solid rgba(168,85,247,0.3)', textAlign: 'center' }}>
        <h3 style={{ color: 'white', fontFamily: 'Poppins,sans-serif', fontWeight: 800, margin: '0 0 4px' }}>📷 Test QR Scan</h3>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', margin: '0 0 16px', lineHeight: 1.5 }}>
          First create the test event above, then tap below to simulate scanning the QR code at the door. It'll give you +25 points!
        </p>
        {/* Show the actual QR code */}
        <div style={{ display: 'inline-block', padding: 12, background: 'white', borderRadius: 12, marginBottom: 16 }}>
          <img
            src={`https://chart.googleapis.com/chart?chs=180x180&cht=qr&chl=${encodeURIComponent(TEST_QR_VALUE)}&choe=UTF-8`}
            width={180} height={180} alt="Test QR Code"
            style={{ display: 'block' }}
          />
        </div>
        <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', marginBottom: 14 }}>
          This is what you'd print and put at the door. Scan it with the button below!
        </p>
        <button onClick={() => setShowQR(true)} style={{ width: '100%', padding: '13px', background: 'linear-gradient(135deg,#a855f7,#ec4899)', border: 'none', borderRadius: 999, color: 'white', fontWeight: 800, fontSize: '14px', cursor: 'pointer', boxShadow: '0 4px 20px rgba(168,85,247,0.4)', fontFamily: 'Poppins,sans-serif' }}>
          📷 Open Camera & Scan
        </button>
      </div>

      {/* Navigation shortcuts */}
      <div style={{ ...cardStyle, background: 'rgba(255,255,255,0.03)' }}>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', marginBottom: 12 }}>QUICK NAVIGATION FOR TESTING</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {[
            ['👥 Friends', '/friends'],
            ['🎵 My Events', '/my-events'],
            ['🗺️ Map', '/map'],
            ['🛍️ Store', '/store'],
            ['🎤 Manage Event', `/event/${TEST_EVENT.id}`],
            ['👤 Profile', '/profile'],
          ].map(([label, path]) => (
            <button key={path} onClick={() => navigate(path)} style={{ padding: '10px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '0.75rem', color: 'rgba(255,255,255,0.7)', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Revert warning */}
      <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '1rem', padding: '14px', textAlign: 'center' }}>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px', margin: 0, lineHeight: 1.6 }}>
          🧹 When you're done testing, delete the test friend, RSVPs and event from Firebase console, and remove the <strong style={{ color: 'rgba(255,255,255,0.6)' }}>/test</strong> route from App.jsx
        </p>
      </div>
    </div>
  )
}
