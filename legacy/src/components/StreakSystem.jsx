import React from 'react'

// Returns streak info from profile data
export function getStreakInfo(profile) {
  const history = profile?.weekly_checkins || {}
  const today = new Date()

  let streak = 0
  let current = new Date(today)

  // Walk back week by week
  for (let i = 0; i < 52; i++) {
    const weekKey = getWeekKey(current)
    if (history[weekKey]) {
      streak++
      current.setDate(current.getDate() - 7)
    } else if (i === 0) {
      // This week — check last week instead (might still be building)
      current.setDate(current.getDate() - 7)
      const lastWeek = getWeekKey(current)
      if (!history[lastWeek]) break
    } else {
      break
    }
  }

  return {
    streak,
    thisWeek: !!history[getWeekKey(today)],
    flame: streak >= 8 ? '🌟' : streak >= 4 ? '🔥' : streak >= 2 ? '✨' : '🎵',
  }
}

export function getWeekKey(date) {
  const d = new Date(date)
  d.setHours(0,0,0,0)
  d.setDate(d.getDate() - d.getDay()) // Start of week (Sunday)
  return d.toISOString().split('T')[0]
}

// Record a check-in for this week
export async function recordWeeklyCheckIn(profile, updateProfile) {
  const weekKey = getWeekKey(new Date())
  const history = profile?.weekly_checkins || {}
  if (!history[weekKey]) {
    await updateProfile({
      weekly_checkins: { ...history, [weekKey]: true }
    })
  }
}

// Streak badge shown on Profile
export function StreakBadge({ profile }) {
  const { streak, flame } = getStreakInfo(profile)
  if (streak === 0) return null

  return (
    <div style={{
      display:'inline-flex', alignItems:'center', gap:6,
      background: streak >= 4 ? 'linear-gradient(135deg,rgba(239,68,68,0.2),rgba(251,191,36,0.15))' : 'rgba(255,255,255,0.06)',
      border: `1px solid ${streak >= 4 ? 'rgba(239,68,68,0.4)' : 'rgba(255,255,255,0.1)'}`,
      borderRadius:999, padding:'4px 12px',
    }}>
      <span style={{ fontSize:'1rem' }}>{flame}</span>
      <span style={{ fontFamily:'Poppins,sans-serif', fontWeight:800, color:'white', fontSize:'13px' }}>{streak}</span>
      <span style={{ color:'rgba(255,255,255,0.4)', fontSize:'11px', fontWeight:600 }}>week{streak!==1?'s':''} streak</span>
    </div>
  )
}
