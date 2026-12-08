import React from 'react'

export function SkeletonBlock({ width='100%', height=16, radius=8, style={} }) {
  return <div className="skeleton" style={{ width, height, borderRadius:radius, ...style }} />
}

export function EventCardSkeleton() {
  return (
    <div style={{ background:'rgba(10,10,30,0.85)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:'1.25rem', padding:'1rem', marginBottom:10 }}>
      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:12 }}>
        <div style={{ flex:1 }}>
          <SkeletonBlock width="55%" height={13} style={{ marginBottom:8 }} />
          <SkeletonBlock width="38%" height={11} style={{ marginBottom:6 }} />
          <SkeletonBlock width="28%" height={10} />
        </div>
        <SkeletonBlock width={44} height={44} radius={999} />
      </div>
      <SkeletonBlock width="100%" height={38} radius={999} />
    </div>
  )
}

export function VenueCardSkeleton() {
  return (
    <div style={{ background:'rgba(10,10,30,0.85)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:'1.25rem', padding:'1.25rem', marginBottom:12 }}>
      <div style={{ display:'flex', alignItems:'center', gap:12 }}>
        <SkeletonBlock width={48} height={48} radius={999} style={{ flexShrink:0 }} />
        <div style={{ flex:1 }}>
          <SkeletonBlock width="50%" height={14} style={{ marginBottom:8 }} />
          <SkeletonBlock width="33%" height={11} />
        </div>
      </div>
    </div>
  )
}

export function PageSkeleton({ type='events', count=4 }) {
  return (
    <div style={{ padding:'1rem', maxWidth:700, margin:'0 auto' }}>
      <SkeletonBlock width="40%" height={28} style={{ marginBottom:20 }} />
      {Array.from({ length:count }).map((_,i) =>
        type === 'venues' ? <VenueCardSkeleton key={i} /> : <EventCardSkeleton key={i} />
      )}
    </div>
  )
}
