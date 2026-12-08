// RSVP system — save events you're going to
import { useState, useEffect } from 'react'
import { db } from './firebase'
import {
  collection, doc, setDoc, deleteDoc, getDocs,
  query, where, serverTimestamp
} from 'firebase/firestore'
import { useAuth } from './AuthContext'

export function useRSVP() {
  const { user } = useAuth()
  const [rsvps, setRsvps] = useState({}) // { eventId: true }
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { setRsvps({}); setLoading(false); return }
    loadRSVPs()
  }, [user])

  const loadRSVPs = async () => {
    try {
      const q = query(collection(db, 'rsvps'), where('user_uid', '==', user.uid))
      const snap = await getDocs(q)
      const map = {}
      snap.docs.forEach(d => { map[d.data().event_id] = true })
      setRsvps(map)
    } catch (e) { console.error(e) }
    setLoading(false)
  }

  const toggleRSVP = async (eventId, eventData = {}) => {
    if (!user) return
    const rsvpId = `${user.uid}_${eventId}`
    if (rsvps[eventId]) {
      // Remove RSVP
      await deleteDoc(doc(db, 'rsvps', rsvpId))
      setRsvps(prev => { const n = {...prev}; delete n[eventId]; return n })
    } else {
      // Add RSVP
      await setDoc(doc(db, 'rsvps', rsvpId), {
        user_uid: user.uid,
        event_id: eventId,
        artist_name: eventData.artist_name || '',
        venue_id: eventData.venue_id || '',
        date: eventData.date || '',
        start_time: eventData.start_time || '',
        ticket_price: eventData.ticket_price || 0,
        genre: eventData.genre || '',
        created_at: serverTimestamp(),
      })
      setRsvps(prev => ({ ...prev, [eventId]: true }))
    }
  }

  const isGoing = (eventId) => !!rsvps[eventId]

  return { rsvps, isGoing, toggleRSVP, loading, refresh: loadRSVPs }
}
